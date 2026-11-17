import { DAY_RE, formatEventDate, TIME_RE } from './dates';

/**
 * Helpers puros de medicación. La pauta es una ayuda ligera: nombre, dosis,
 * periodo y horas fijas. No hay dosis generadas ni registro de tomas; los
 * avisos se calculan a partir de la pauta.
 */

export const MAX_MEDICATION_TIMES = 3;

/** Normaliza y valida las horas del día: únicas, válidas y ordenadas. */
export function normalizeMedicationTimes(times: string[]): string[] | null {
  const valid = times
    .map((time) => time.trim())
    .filter((time) => TIME_RE.test(time));
  const unique = [...new Set(valid)].sort();
  if (unique.length === 0 || unique.length > MAX_MEDICATION_TIMES) return null;
  return unique;
}

/** ¿La pauta cubre el día dado? Respeta inicio, fin y estado activo. */
export function isMedicationActiveOnDay(
  medication: { active: boolean; startsOn: string; endsOn: string | null },
  day: string,
): boolean {
  if (!medication.active) return false;
  if (!DAY_RE.test(day)) return false;
  if (day < medication.startsOn) return false;
  if (medication.endsOn && day > medication.endsOn) return false;
  return true;
}

/** '08:00 y 20:00' / '08:00' para tarjetas y notificaciones. */
export function formatMedicationTimes(times: string[]): string {
  if (times.length === 0) return '';
  if (times.length === 1) return times[0];
  return `${times.slice(0, -1).join(', ')} y ${times[times.length - 1]}`;
}

/** Rango legible: 'desde el 12 nov' / '12 nov – 30 nov'. */
export function formatMedicationPeriod(
  startsOn: string,
  endsOn: string | null,
): string {
  const start = formatEventDate(startsOn);
  return endsOn ? `${start} – ${formatEventDate(endsOn)}` : `desde el ${start}`;
}

/**
 * Expande una pauta a horas concretas ('YYYY-MM-DDTHH:mm') dentro de una
 * ventana. Función pura: la usa el programador de notificaciones y el resumen
 * diario. Recorta por starts_on y ends_on.
 */
export function expandMedicationTimes(
  medication: {
    id: string;
    active: boolean;
    startsOn: string;
    endsOn: string | null;
    times: string[];
  },
  fromDay: string,
  toDay: string,
): { medicationId: string; scheduledAt: string }[] {
  if (!medication.active) return [];
  if (!DAY_RE.test(fromDay) || !DAY_RE.test(toDay) || fromDay > toDay) return [];

  const start = medication.startsOn > fromDay ? medication.startsOn : fromDay;
  const end =
    medication.endsOn && medication.endsOn < toDay ? medication.endsOn : toDay;
  if (start > end) return [];

  const result: { medicationId: string; scheduledAt: string }[] = [];
  for (let day = start; day <= end; day = nextDay(day)) {
    for (const time of medication.times) {
      result.push({ medicationId: medication.id, scheduledAt: `${day}T${time}` });
    }
  }
  return result.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
}

/** Día siguiente en ISO, sin date-fns para mantener la función portable. */
function nextDay(day: string): string {
  const [year, month, dayNum] = day.split('-').map(Number);
  const date = new Date(year, month - 1, dayNum + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Texto de un aviso puntual de medicación (título y cuerpo de la notificación). */
export function buildMedicationAlert(
  medication: { name: string; dose: string; times: string[] },
  petName: string,
  time: string,
): { title: string; body: string } {
  return {
    title: `💊 ${petName} · ${medication.name}`,
    body: `${medication.dose} · ${time}`,
  };
}
