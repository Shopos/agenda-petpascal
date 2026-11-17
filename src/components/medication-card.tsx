import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { formatMedicationTimes } from '@/lib/medication';
import type { Medication } from '@/types';

/**
 * Tarjeta informativa de medicación para la vista «Hoy». Solo recordatorio:
 * sin botón de «tomada», el seguimiento de tomas no existe en esta app.
 */
export function MedicationCard({
  medication,
  petName,
}: {
  medication: Medication;
  /** Nombre de la mascota, visible cuando hay varias. */
  petName?: string;
}) {
  return (
    <Card>
      <View style={styles.header}>
        <ThemedText type="smallBold" numberOfLines={1}>
          💊 {medication.name}
          {petName ? ` · ${petName}` : ''}
        </ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {medication.dose} · {formatMedicationTimes(medication.times)}
      </ThemedText>
      {medication.notes && (
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
          {medication.notes}
        </ThemedText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 2,
  },
});
