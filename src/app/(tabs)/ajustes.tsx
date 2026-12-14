import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { createBackup, restoreBackup } from '@/db/backup';
import { db } from '@/db/client';
import { currentVersion, latestVersion } from '@/db/migrations';
import { listPets } from '@/db/pets';
import { getBoolSetting, getSetting, setBoolSetting, setSetting } from '@/db/settings';
import { useTheme } from '@/hooks/use-theme';
import { backupFileName, parseBackupJson, type BackupFile } from '@/lib/backup';
import { exportBackupFile, pickBackupText } from '@/lib/backup-io';
import { formatTimeInput, maskTimeInput, parseTimeInput } from '@/lib/date-input';
import {
  SUMMARY_DEFAULT_TIME,
  SUMMARY_ENABLED_KEY,
  SUMMARY_TIME_KEY,
  type NotificationPermissionState,
  getExactAlarmState,
  getNotificationPermissionState,
  getScheduledNotificationsInfo,
  refreshDailySummaries,
  requestExactAlarmPermission,
  requestNotificationPermission,
  scheduleTestNotification,
  syncAllNotifications,
} from '@/lib/notify';

const MEDICATION_ALARMS_KEY = 'medication_alarms';

function tableCount(table: string, where = '1 = 1'): number {
  const row = db.getFirstSync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`,
  );
  return row?.n ?? 0;
}

/**
 * Estado de la instalación, ajustes de avisos y copia de seguridad JSON.
 */
export default function SettingsScreen() {
  const colors = useTheme();

  const [medicationAlarms, setMedicationAlarms] = useState(
    getBoolSetting(MEDICATION_ALARMS_KEY, true),
  );
  const [summaryEnabled, setSummaryEnabled] = useState(
    getBoolSetting(SUMMARY_ENABLED_KEY, false),
  );
  const [summaryTime, setSummaryTime] = useState(
    formatTimeInput(getSetting(SUMMARY_TIME_KEY) ?? SUMMARY_DEFAULT_TIME),
  );
  const [timeError, setTimeError] = useState<string | null>(null);
  const [notifState, setNotifState] = useState<NotificationPermissionState | null>(null);
  const [exactState, setExactState] = useState<NotificationPermissionState | null>(null);
  const [scheduled, setScheduled] = useState<{ count: number; next: string | null } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [backupHint, setBackupHint] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState<'export' | 'import' | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  const counts = useMemo(() => {
    void dataVersion; // fuerza el recálculo tras restaurar una copia
    return {
      pets: tableCount('pets', 'deleted_at IS NULL'),
      weights: tableCount('weights'),
      events: tableCount('events', 'deleted_at IS NULL'),
      medications: tableCount('medications', 'deleted_at IS NULL'),
    };
  }, [dataVersion]);

  const loadStates = useCallback(() => {
    getNotificationPermissionState().then(setNotifState).catch(() => setNotifState(null));
    getExactAlarmState().then(setExactState).catch(() => setExactState(null));
    getScheduledNotificationsInfo().then(setScheduled).catch(() => setScheduled(null));
  }, []);

  useFocusEffect(
    useCallback(() => {
      setDataVersion((value) => value + 1);
      loadStates();
    }, [loadStates]),
  );

  useEffect(() => {
    loadStates();
  }, [loadStates]);

  const permissionLabel: Record<NotificationPermissionState, string> = {
    granted: 'Concedido',
    denied: 'Denegado',
    undetermined: 'Sin decidir',
  };

  function toggleMedicationAlarms(value: boolean) {
    setMedicationAlarms(value);
    setBoolSetting(MEDICATION_ALARMS_KEY, value);
    setHint(value ? 'Avisos de medicación activados.' : 'Avisos de medicación desactivados.');
    void syncAllNotifications();
  }

  function toggleSummary(value: boolean) {
    setSummaryEnabled(value);
    setBoolSetting(SUMMARY_ENABLED_KEY, value);
    setHint(
      value
        ? 'El resumen llegará una vez al día a la hora indicada.'
        : 'Resumen diario desactivado.',
    );
    void refreshDailySummaries();
  }

  function saveSummaryTime() {
    const parsed = parseTimeInput(summaryTime);
    if (!parsed) {
      setTimeError('La hora debe estar entre 00:00 y 23:59.');
      return;
    }
    setTimeError(null);
    setSetting(SUMMARY_TIME_KEY, parsed);
    setHint(`Resumen diario a las ${parsed}.`);
    void refreshDailySummaries();
  }

  async function grantPermission() {
    const granted = await requestNotificationPermission();
    loadStates();
    setHint(granted ? 'Permiso concedido.' : 'Permiso denegado: los avisos no se mostrarán.');
    if (granted) void refreshDailySummaries();
  }

  async function grantExactAlarm() {
    const granted = await requestExactAlarmPermission();
    loadStates();
    setHint(
      granted
        ? 'Alarmas exactas activadas: los avisos sonarán a la hora.'
        : 'Sin alarmas exactas, los avisos pueden llegar con algunos minutos de retraso.',
    );
  }

  async function resyncNotifications() {
    setHint('Reprogramando avisos…');
    await syncAllNotifications();
    loadStates();
    setHint('Avisos reprogramados desde la base de datos.');
  }

  async function testNotification() {
    setHint('Enviando aviso de prueba en 12 s…');
    try {
      const [firstPet] = listPets();
      await scheduleTestNotification(firstPet?.name ?? 'Tu mascota', firstPet?.id);
      loadStates();
      setHint('Aviso programado: cierra la app y revisa la barra de notificaciones.');
    } catch (error) {
      console.warn(error);
      setHint('No se pudo enviar el aviso de prueba.');
    }
  }

  async function exportBackup() {
    if (backupBusy) return;
    setBackupBusy('export');
    setBackupHint(null);
    try {
      const backup = createBackup(Constants.expoConfig?.version ?? 'desconocida');
      const json = JSON.stringify(backup, null, 2);
      const result = await exportBackupFile(json, backupFileName());
      setBackupHint(
        result.shared
          ? 'Copia preparada: elige dónde guardarla en el selector del sistema.'
          : 'Copia generada, pero este dispositivo no ofrece un selector para compartirla.',
      );
    } catch (error) {
      console.warn('No se pudo exportar la copia:', error);
      setBackupHint(error instanceof Error ? error.message : 'No se pudo exportar la copia.');
    } finally {
      setBackupBusy(null);
    }
  }

  async function importBackup() {
    if (backupBusy) return;
    setBackupBusy('import');
    setBackupHint(null);

    let selected: BackupFile | null = null;
    try {
      const picked = await pickBackupText();
      if (picked.canceled) return;

      const parsed = parseBackupJson(picked.text, latestVersion());
      if (!parsed.ok) {
        setBackupHint(`Copia no válida: ${parsed.error}`);
        return;
      }
      selected = parsed.backup;
    } catch (error) {
      console.warn('No se pudo leer la copia:', error);
      setBackupHint(error instanceof Error ? error.message : 'No se pudo leer el archivo.');
      return;
    } finally {
      setBackupBusy(null);
    }

    if (!selected) return;
    const backup = selected;
    const { pets, events, weights, medications } = backup.data;

    Alert.alert(
      'Restaurar copia de seguridad',
      `Se reemplazarán TODOS los datos actuales por:\n\n` +
        `• ${pets.length} ${pets.length === 1 ? 'mascota' : 'mascotas'}\n` +
        `• ${events.length} eventos\n` +
        `• ${weights.length} pesos\n` +
        `• ${medications.length} pautas de medicación\n\n` +
        'Las fotos no se incluyen y quedarán sin imagen. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: () => {
            void performRestore(backup);
          },
        },
      ],
    );
  }

  async function performRestore(backup: BackupFile) {
    setBackupBusy('import');
    setBackupHint('Restaurando copia…');
    try {
      restoreBackup(backup);
      setDataVersion((value) => value + 1);
      await Promise.allSettled([syncAllNotifications(), refreshDailySummaries()]);
      loadStates();
      setBackupHint(
        `Copia restaurada: ${backup.data.pets.length} mascotas, ` +
          `${backup.data.events.length} eventos y ${backup.data.weights.length} pesos.`,
      );
    } catch (error) {
      console.warn('No se pudo restaurar la copia:', error);
      setBackupHint('No se pudo restaurar la copia. Los datos actuales no se han modificado.');
    } finally {
      setBackupBusy(null);
    }
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">Datos</ThemedText>
        <Row label="Mascotas activas" value={String(counts.pets)} />
        <Row label="Registros de peso" value={String(counts.weights)} />
        <Row label="Eventos guardados" value={String(counts.events)} />
        <Row label="Pautas de medicación" value={String(counts.medications)} />
      </ThemedView>

      {/* Avisos */}
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">Avisos</ThemedText>

        <SwitchRow
          label="Avisos de medicación"
          value={medicationAlarms}
          onChange={toggleMedicationAlarms}
        />
        <ThemedText type="small" themeColor="textSecondary">
          Se programan las dosis más próximas (máx. 400). Al abrir la app se recalculan.
        </ThemedText>

        <SwitchRow
          label="Resumen diario"
          value={summaryEnabled}
          onChange={toggleSummary}
        />

        {summaryEnabled && (
          <View>
            <ThemedText type="small" themeColor="textSecondary">
              Hora del resumen
            </ThemedText>
            <View style={styles.timeRow}>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.background, color: colors.text },
                ]}
                value={summaryTime}
                onChangeText={(text) => setSummaryTime(maskTimeInput(summaryTime, text))}
                onEndEditing={saveSummaryTime}
                onSubmitEditing={saveSummaryTime}
                placeholder="HH:MM"
                placeholderTextColor={colors.textSecondary}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={5}
                returnKeyType="done"
              />
            </View>
            {timeError && (
              <ThemedText type="small" style={{ color: colors.danger }}>
                {timeError}
              </ThemedText>
            )}
          </View>
        )}

        <Row
          label="Permiso de notificaciones"
          value={notifState ? permissionLabel[notifState] : '…'}
        />
        {notifState !== 'granted' && (
          <ThemedText type="small" style={{ color: colors.accent }} onPress={grantPermission}>
            Conceder permiso de notificaciones
          </ThemedText>
        )}

        <Row
          label="Alarmas exactas"
          value={exactState ? permissionLabel[exactState] : '…'}
        />
        {exactState !== 'granted' && (
          <ThemedText type="small" style={{ color: colors.accent }} onPress={grantExactAlarm}>
            Activar alarmas exactas
          </ThemedText>
        )}

        <Row label="Avisos programados" value={scheduled ? String(scheduled.count) : '…'} />
        <Row label="Próximo aviso" value={scheduled?.next ?? 'Sin avisos'} />

        <ThemedText type="small" style={{ color: colors.accent }} onPress={resyncNotifications}>
          Reprogramar avisos
        </ThemedText>

        <ThemedText type="small" style={{ color: colors.accent }} onPress={testNotification}>
          Probar notificación (12 s)
        </ThemedText>

        <ThemedText type="small" themeColor="textSecondary">
          Los avisos se programan en este móvil; si lo apagas o fuerzas la app,
          pueden retrasarse. Los avisos exactos se validan en el APK local.
        </ThemedText>
      </ThemedView>

      {hint && (
        <ThemedText type="small" themeColor="textSecondary">
          {hint}
        </ThemedText>
      )}

      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">Base de datos</ThemedText>
        <Row label="Versión del esquema" value={`${currentVersion()} (última: ${latestVersion()})`} />
        <Row label="Almacenamiento" value="Solo en este dispositivo" />
      </ThemedView>

      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">Copia de seguridad</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Exporta un archivo JSON con mascotas, eventos, pesos, medicación y
          ajustes. No incluye las fotos de las mascotas.
        </ThemedText>

        <Button
          label="Exportar copia de seguridad"
          onPress={() => void exportBackup()}
          busy={backupBusy === 'export'}
          disabled={backupBusy !== null}
        />
        <Button
          label="Restaurar desde archivo"
          variant="secondary"
          onPress={() => void importBackup()}
          busy={backupBusy === 'import'}
          disabled={backupBusy !== null}
        />

        {backupHint && (
          <ThemedText type="small" themeColor="textSecondary">
            {backupHint}
          </ThemedText>
        )}

        <ThemedText type="small" themeColor="textSecondary">
          La restauración reemplaza todos los datos actuales y no se puede
          deshacer. Las fotos quedarán sin imagen. Guarda la copia fuera del
          móvil: desinstalar la app borra sus datos.
        </ThemedText>
      </ThemedView>

      <ThemedText type="small" themeColor="textSecondary">
        Agenda PET v{Constants.expoConfig?.version ?? '?'}
      </ThemedText>
    </ScrollView>
    </ThemedView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <ThemedView style={styles.row}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="small">{value}</ThemedText>
    </ThemedView>
  );
}

function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const colors = useTheme();
  return (
    <View style={styles.switchRow}>
      <ThemedText type="small">{label}</ThemedText>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.backgroundSelected, true: colors.primary }}
        thumbColor={colors.onPrimary}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    padding: 16,
    gap: 16,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    minWidth: 120,
  },
});
