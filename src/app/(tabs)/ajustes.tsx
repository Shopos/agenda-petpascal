import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Switch, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { currentVersion, latestVersion } from '@/db/migrations';
import { getBoolSetting, getSetting, setBoolSetting, setSetting } from '@/db/settings';
import { usePets } from '@/hooks/use-pets';
import { useTheme } from '@/hooks/use-theme';
import { formatTimeInput, maskTimeInput, parseTimeInput } from '@/lib/date-input';
import {
  SUMMARY_DEFAULT_TIME,
  SUMMARY_ENABLED_KEY,
  SUMMARY_TIME_KEY,
  type NotificationPermissionState,
  getExactAlarmState,
  getNotificationPermissionState,
  refreshDailySummaries,
  requestExactAlarmPermission,
  requestNotificationPermission,
  scheduleTestNotification,
  syncAllNotifications,
} from '@/lib/notify';

const MEDICATION_ALARMS_KEY = 'medication_alarms';

function tableCount(table: string): number {
  const row = db.getFirstSync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return row?.n ?? 0;
}

/**
 * Estado de la instalación y ajustes de avisos. En la Fase 3 se añadirá el
 * export/import JSON (copia de seguridad).
 */
export default function SettingsScreen() {
  const pets = usePets();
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
  const [hint, setHint] = useState<string | null>(null);

  const loadStates = useCallback(() => {
    getNotificationPermissionState().then(setNotifState).catch(() => setNotifState(null));
    getExactAlarmState().then(setExactState).catch(() => setExactState(null));
  }, []);

  useFocusEffect(
    useCallback(() => {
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

  async function testNotification() {
    setHint('Enviando aviso de prueba…');
    try {
      await scheduleTestNotification(pets[0]?.name ?? 'Tu mascota');
      setHint('Aviso de prueba enviado: revisa la barra de notificaciones.');
    } catch (error) {
      console.warn(error);
      setHint('No se pudo enviar el aviso de prueba.');
    }
  }

  return (
    <ThemedView style={styles.container}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">Datos</ThemedText>
        <Row label="Mascotas activas" value={String(pets.length)} />
        <Row label="Registros de peso" value={String(tableCount('weights'))} />
        <Row label="Eventos guardados" value={String(tableCount('events'))} />
      </ThemedView>

      {/* Avisos */}
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">Avisos</ThemedText>

        <SwitchRow
          label="Avisos de medicación"
          value={medicationAlarms}
          onChange={toggleMedicationAlarms}
        />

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

        <ThemedText type="small" style={{ color: colors.accent }} onPress={testNotification}>
          Probar notificación
        </ThemedText>

        <ThemedText type="small" themeColor="textSecondary">
          Los avisos se programan en este móvil; si lo apagas o fuerzas la app,
          pueden retrasarse. Los avisos exactos se validan en el APK beta.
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
          Llegará en la Fase 3 (export/import JSON). Hasta entonces, los datos solo
          viven en este móvil: tenlo en cuenta antes de desinstalar la app.
        </ThemedText>
      </ThemedView>

      <ThemedText type="small" themeColor="textSecondary">
        Mascotas v{Constants.expoConfig?.version ?? '?'} · Fase 2
      </ThemedText>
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
  container: {
    flex: 1,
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
