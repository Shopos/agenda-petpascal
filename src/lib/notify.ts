import {
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getBoolSetting, getSetting } from '@/db/settings';
import { listActiveMedications } from '@/db/medications';
import { listPets } from '@/db/pets';
import { listEventsOnDay, listUpcomingEvents } from '@/db/events';
import { dayOffsetISO, todayISO } from '@/lib/dates';
import { buildMedicationAlert, expandMedicationTimes } from '@/lib/medication';
import { buildDailySummary } from '@/lib/summary';

/**
 * Avisos locales de medicación. Todo se programa en el dispositivo: no hay
 * push, ni servidor, ni token de Expo.
 *
 * Estrategia: la BD es la fuente de verdad. Al guardar/pausar/borrar una pauta
 * o al abrir la app se cancela TODO lo nuestro y se reconstruye desde la BD
 * (ventana de 30 días). Con pocas pautas es más simple y fiable que guardar
 * identificadores uno a uno.
 *
 * El permiso de notificaciones se pide solo desde Ajustes (decisión del
 * usuario); programar sin permiso es inocuo y Android < 13 no lo necesita.
 */

export const MEDICATION_CHANNEL = 'medicacion';
export const SUMMARY_CHANNEL = 'resumen';

/** Ventana de programación: suficiente y acotada para no acumular alarmas. */
const WINDOW_DAYS = 30;
/** Tope de alarmas de medicación para no superar el límite práctico de Android. */
const MAX_MEDICATION_ALARMS = 400;

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined';

/** Crea los canales Android. Sin canal no aparece el diálogo de permiso 13+. */
export async function ensureNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(MEDICATION_CHANNEL, {
    name: 'Medicación',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync(SUMMARY_CHANNEL, {
    name: 'Resumen diario',
    importance: AndroidImportance.LOW,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
}

/** Estado del permiso de notificaciones, sin efectos visibles. */
export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted) return 'granted';
  if (settings.canAskAgain) return 'undetermined';
  return 'denied';
}

/** Pide el permiso de notificaciones. Solo se llama desde Ajustes. */
export async function requestNotificationPermission(): Promise<boolean> {
  const settings = await Notifications.requestPermissionsAsync();
  return settings.granted;
}

/** Estado del permiso de alarmas exactas (Android 12+). */
export async function getExactAlarmState(): Promise<NotificationPermissionState> {
  try {
    const settings = await Notifications.getExactAlarmPermissionsAsync();
    if (settings.granted) return 'granted';
    return settings.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    // Sin el APK local no hay permiso de alarmas exactas declarado.
    return 'denied';
  }
}

/** Abre los ajustes del sistema para conceder alarmas exactas. */
export async function requestExactAlarmPermission(): Promise<boolean> {
  try {
    const settings = await Notifications.requestExactAlarmPermissionsAsync();
    return settings.granted;
  } catch {
    return false;
  }
}

interface DesiredDose {
  medicationId: string;
  scheduledAt: string;
  petId: string;
  time: string;
}

/**
 * Reconstruye TODAS las alarmas de medicación desde la BD.
 * Cancela lo nuestro que ya no corresponde y programa lo que falta.
 */
export async function rebuildMedicationNotifications(): Promise<void> {
  if (!getBoolSetting('medication_alarms', true)) {
    await cancelAllMedicationNotifications();
    return;
  }

  const from = todayISO();
  const to = dayOffsetISO(WINDOW_DAYS);
  const nowLocal = nowLocalIso();

  const pets = listPets();
  const petNames: Record<string, string> = {};
  for (const pet of pets) petNames[pet.id] = pet.name;

  const medications = listActiveMedications();
  const medicationById = new Map(medications.map((m) => [m.id, m]));

  const desiredAll: { key: string; dose: DesiredDose }[] = [];
  for (const medication of medications) {
    for (const dose of expandMedicationTimes(medication, from, to)) {
      // Lo que quedó en el pasado no se programa.
      if (dose.scheduledAt <= nowLocal) continue;
      desiredAll.push({
        key: `${dose.medicationId}|${dose.scheduledAt}`,
        dose: {
          medicationId: dose.medicationId,
          scheduledAt: dose.scheduledAt,
          petId: medication.petId,
          time: dose.scheduledAt.slice(11, 16),
        },
      });
    }
  }

  desiredAll.sort((a, b) => a.dose.scheduledAt.localeCompare(b.dose.scheduledAt) || a.key.localeCompare(b.key));
  const trimmed = desiredAll.length > MAX_MEDICATION_ALARMS;
  if (trimmed) {
    console.warn(
      `Avisos de medicación recortados: ${desiredAll.length} dosis, se programan las ${MAX_MEDICATION_ALARMS} más próximas.`,
    );
  }
  const desired = new Map(desiredAll.slice(0, MAX_MEDICATION_ALARMS).map((item) => [item.key, item.dose]));

  // Lo nuestro en el sistema, identificado por el data marcado.
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of scheduled) {
    const data = request.content.data as { type?: string } | undefined;
    if (data?.type !== 'medication') continue;
    const key = triggerKey(request);
    if (!desired.has(key)) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
    desired.delete(key);
  }

  // Lo que falta por programar.
  for (const dose of desired.values()) {
    const medication = medicationById.get(dose.medicationId);
    if (!medication) continue;
    const alert = buildMedicationAlert(medication, petNames[dose.petId] ?? 'Tu mascota', dose.time);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: alert.title,
        body: alert.body,
        data: {
          type: 'medication',
          medicationId: dose.medicationId,
          petId: dose.petId,
          url: `/mascota/${dose.petId}`,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: localDateFromLocalIso(dose.scheduledAt),
        channelId: MEDICATION_CHANNEL,
        // Aviso de medicación: si hay permiso de alarmas exactas, que suene a la hora.
        delivery: 'alarmClock',
      },
    });
  }
}

/** Versión tolerante para llamar tras guardar/pausar/borrar una pauta. */
export async function syncMedicationNotifications(): Promise<void> {
  try {
    await rebuildMedicationNotifications();
  } catch (error) {
    console.warn('No se pudieron actualizar los avisos de medicación:', error);
  }
}
/** Cancela todas las alarmas de medicación (pausa total o pautas borradas). */
export async function cancelAllMedicationNotifications(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of scheduled) {
    const data = request.content.data as { type?: string } | undefined;
    if (data?.type === 'medication') {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  }
}

/** 'YYYY-MM-DDTHH:mm' local → Date en la zona horaria del móvil (sin ISO/UTC). */
export function localDateFromLocalIso(localIso: string): Date {
  const day = localIso.slice(0, 10).split('-').map(Number);
  const time = localIso.slice(11, 16).split(':').map(Number);
  return new Date(day[0], day[1] - 1, day[2], time[0] ?? 0, time[1] ?? 0);
}

/** Ahora en formato local 'YYYY-MM-DDTHH:mm', para comparar con scheduledAt. */
export function nowLocalIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Extrae `${medicationId}|${scheduledAt}` del trigger ya programado. */
function triggerKey(request: Notifications.NotificationRequest): string {
  const data = request.content.data as { medicationId?: string } | undefined;
  const trigger = request.trigger as
    | { type?: string; date?: number | Date }
    | null
    | undefined;
  if (!trigger || trigger.type !== 'date' || trigger.date == null) return '';
  const date = new Date(trigger.date);
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return `${data?.medicationId ?? ''}|${day}T${time}`;
}

/**
 * Notificación de prueba para verificar canal, sonido y deep link. Se programa
 * con 12 s para poder cerrar la app y comprobar el aviso en segundo plano.
 */
export async function scheduleTestNotification(petName: string, petId?: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `💊 Prueba de aviso · ${petName}`,
      body: 'Cierra la app: llegará en unos segundos. Tócala para abrir el detalle.',
      data: { type: 'test', url: petId ? `/mascota/${petId}` : '/' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 12,
      channelId: MEDICATION_CHANNEL,
    },
  });
}

/** Resumen de lo programado, para poder verificar los avisos desde Ajustes. */
export async function getScheduledNotificationsInfo(): Promise<{
  count: number;
  next: string | null;
}> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const ours = scheduled.filter((request) => {
    const type = (request.content.data as { type?: string } | undefined)?.type;
    return type === 'medication' || type === 'summary' || type === 'test';
  });
  if (ours.length === 0) return { count: 0, next: null };

  const dated = ours
    .map((request) => ({ title: request.content.title ?? 'Aviso', date: triggerDate(request) }))
    .filter((item): item is { title: string; date: Date } => item.date != null)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const first = dated[0] ?? { title: ours[0].content.title ?? 'Aviso', date: new Date() };
  return {
    count: ours.length,
    next: `${first.title} · ${formatLocalTime(first.date)}`,
  };
}

/** Fecha efectiva de un trigger de fecha o intervalo. */
function triggerDate(request: Notifications.NotificationRequest): Date | null {
  const trigger = request.trigger as
    | { date?: number | Date; seconds?: number }
    | null
    | undefined;
  if (trigger?.date != null) return new Date(trigger.date);
  if (trigger?.seconds != null) return new Date(Date.now() + trigger.seconds * 1000);
  return null;
}

function formatLocalTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/* ---------- Resumen diario ---------- */

export const SUMMARY_ENABLED_KEY = 'summary_enabled';
export const SUMMARY_TIME_KEY = 'summary_time';
export const SUMMARY_DEFAULT_TIME = '09:00';

const SUMMARY_WINDOW_DAYS = 7;

/**
 * Reprograma los resúmenes diarios: 7 notificaciones individuales con el
 * texto calculado en el momento de programar. Sin pendientes ese día, no se
 * programa nada. El texto se refresca al abrir la app o al cambiar datos.
 */
export async function syncDailySummaries(): Promise<void> {
  // Primero fuera lo nuestro: si está desactivado, no se reprograma nada.
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of scheduled) {
    const data = request.content.data as { type?: string } | undefined;
    if (data?.type === 'summary') {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  }

  if (!getBoolSetting(SUMMARY_ENABLED_KEY, false)) return;

  const time = getSetting(SUMMARY_TIME_KEY) ?? SUMMARY_DEFAULT_TIME;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;

  const pets = listPets();
  const nowLocal = nowLocalIso();

  for (let offset = 0; offset < SUMMARY_WINDOW_DAYS; offset++) {
    const day = dayOffsetISO(offset);
    const scheduledAt = `${day}T${time}`;
    if (scheduledAt <= nowLocal) continue;

    const events = listEventsOnDay(day);
    const medications = listActiveMedications().filter(
      (medication) =>
        medication.active && day >= medication.startsOn && (!medication.endsOn || day <= medication.endsOn),
    );
    const weekEventCount = listUpcomingEvents(dayOffsetISO(1), dayOffsetISO(7)).length;

    const summary = buildDailySummary(day, pets, events, medications, weekEventCount);
    if (!summary) continue;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: summary.title,
        body: summary.body,
        data: { type: 'summary', url: '/' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: localDateFromLocalIso(scheduledAt),
        channelId: SUMMARY_CHANNEL,
      },
    });
  }
}

/** Versión tolerante para Ajustes y el arranque de la app. */
export async function refreshDailySummaries(): Promise<void> {
  try {
    await syncDailySummaries();
  } catch (error) {
    console.warn('No se pudo actualizar el resumen diario:', error);
  }
}

/**
 * Sincroniza todo lo programable tras un cambio de datos (evento guardado,
 * pauta guardada, dosis completada…). Tolerante: un fallo no rompe la UI.
 */
export async function syncAllNotifications(): Promise<void> {
  try {
    await rebuildMedicationNotifications();
  } catch (error) {
    console.warn('No se pudieron actualizar los avisos de medicación:', error);
  }
  await refreshDailySummaries();
}
