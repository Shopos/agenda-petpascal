import Constants from 'expo-constants';

import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { currentVersion, latestVersion } from '@/db/migrations';
import { usePets } from '@/hooks/use-pets';

function tableCount(table: string): number {
  const row = db.getFirstSync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return row?.n ?? 0;
}

/**
 * Estado de la instalación. En la Fase 3 esta pantalla tendrá el
 * export/import JSON (copia de seguridad) y los ajustes de avisos.
 */
export default function SettingsScreen() {
  const pets = usePets();

  return (
    <ThemedView style={styles.container}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">Datos</ThemedText>
        <Row label="Mascotas activas" value={String(pets.length)} />
        <Row label="Registros de peso" value={String(tableCount('weights'))} />
        <Row label="Eventos guardados" value={String(tableCount('events'))} />
      </ThemedView>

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
        Mascotas v{Constants.expoConfig?.version ?? '?'} · Fase 0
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
});
