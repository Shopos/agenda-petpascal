import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { WeightChart } from '@/components/weight-chart';
import { deleteWeight } from '@/db/weights';
import { useTheme } from '@/hooks/use-theme';
import { formatEventDate } from '@/lib/dates';
import { formatKg, formatKgDelta, kgDelta } from '@/lib/weight';
import type { Weight } from '@/types';

/**
 * Sección «Peso» del detalle de mascota. Dato casual: valor reciente,
 * variación, gráfica si hay 2+ registros y lista editable.
 */
export function WeightSection({
  petId,
  weights,
  refresh,
}: {
  petId: string;
  weights: Weight[];
  refresh: () => void;
}) {
  const colors = useTheme();
  const router = useRouter();

  const latest = weights[0];
  const previous = weights[1];
  const delta = latest && previous ? kgDelta(latest.kg, previous.kg) : null;

  function confirmDelete(weight: Weight) {
    Alert.alert(
      'Eliminar peso',
      `¿Eliminar la medición del ${formatEventDate(weight.measuredAt)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            try {
              deleteWeight(weight.id);
            } catch (error) {
              console.error(error);
              Alert.alert('Error', 'No se pudo eliminar la medición.');
            }
            refresh();
          },
        },
      ],
    );
  }

  return (
    <Card>
      <ThemedText type="smallBold">Peso</ThemedText>

      {latest ? (
        <View style={styles.summary}>
          <ThemedText type="subtitle">{formatKg(latest.kg)}</ThemedText>
          <ThemedText themeColor="textSecondary">
            {formatEventDate(latest.measuredAt)}
          </ThemedText>
        </View>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Aún no hay pesos registrados.
        </ThemedText>
      )}

      {delta != null && (
        <ThemedText type="small" style={{ color: colors.accent }}>
          {formatKgDelta(delta)} respecto a la medición anterior
        </ThemedText>
      )}

      {weights.length >= 2 && <WeightChart weights={weights} />}

      <Button
        label="Registrar peso"
        variant="secondary"
        onPress={() => router.push(`/peso/nueva?petId=${petId}`)}
      />

      {/* Lista de mediciones: toque para editar, icono para borrar */}
      {weights.length > 0 && (
        <View style={styles.list}>
          {weights.map((weight) => (
            <View key={weight.id} style={styles.row}>
              <Pressable
                style={styles.rowMain}
                onPress={() => router.push(`/peso/${weight.id}/editar`)}
                accessibilityLabel={`Editar peso del ${formatEventDate(weight.measuredAt)}`}>
                <ThemedText type="small" numberOfLines={1}>
                  {formatEventDate(weight.measuredAt)}
                  {weight.note ? ` · ${weight.note}` : ''}
                </ThemedText>
                <ThemedText type="smallBold">{formatKg(weight.kg)}</ThemedText>
              </Pressable>
              <Pressable
                onPress={() => confirmDelete(weight)}
                hitSlop={8}
                accessibilityLabel={`Eliminar peso del ${formatEventDate(weight.measuredAt)}`}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  summary: {
    gap: 2,
  },
  list: {
    gap: 4,
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(128,128,128,0.3)',
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
});
