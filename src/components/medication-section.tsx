import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { formatMedicationPeriod, formatMedicationTimes } from '@/lib/medication';
import type { Medication } from '@/types';

/**
 * Sección «Medicación» del detalle de mascota. Ayuda ligera: pautas activas
 * arriba, pausadas/terminadas abajo; pausar y borrar viven en la edición.
 */
export function MedicationSection({
  petId,
  medications,
}: {
  petId: string;
  medications: Medication[];
}) {
  const router = useRouter();

  const active = medications.filter((medication) => medication.active);
  const paused = medications.filter((medication) => !medication.active);

  return (
    <Card>
      <ThemedText type="smallBold">Medicación</ThemedText>

      {medications.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          Aún no hay medicaciones registradas.
        </ThemedText>
      )}

      {active.map((medication) => (
        <MedicationRow
          key={medication.id}
          medication={medication}
          onPress={() => router.push(`/medicamento/${medication.id}/editar`)}
        />
      ))}

      {paused.length > 0 && (
        <>
          <ThemedText type="small" themeColor="textSecondary" style={styles.pausedTitle}>
            Pausadas o terminadas
          </ThemedText>
          {paused.map((medication) => (
            <MedicationRow
              key={medication.id}
              medication={medication}
              dimmed
              onPress={() => router.push(`/medicamento/${medication.id}/editar`)}
            />
          ))}
        </>
      )}

      <Button
        label="Añadir medicación"
        variant="secondary"
        onPress={() => router.push(`/medicamento/nueva?petId=${petId}`)}
      />
    </Card>
  );
}

function MedicationRow({
  medication,
  dimmed,
  onPress,
}: {
  medication: Medication;
  dimmed?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      accessibilityLabel={`Editar ${medication.name}`}>
      <View style={styles.rowText}>
        <ThemedText type="small" style={dimmed ? styles.dimmed : null}>
          {medication.name} · {medication.dose}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={dimmed ? styles.dimmed : null}>
          {formatMedicationTimes(medication.times)} ·{' '}
          {formatMedicationPeriod(medication.startsOn, medication.endsOn)}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pausedTitle: {
    marginTop: 8,
  },
  row: {
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(128,128,128,0.3)',
  },
  rowText: {
    gap: 2,
  },
  dimmed: {
    opacity: 0.6,
  },
});
