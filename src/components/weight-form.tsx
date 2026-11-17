import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet, TextInput } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDateInput, maskDateInput, parseDateInput } from '@/lib/date-input';
import { todayISO } from '@/lib/dates';
import { formatKg, KG_MAX, KG_MIN, parseKgInput } from '@/lib/weight';
import type { Weight } from '@/types';

export type WeightFormValues = {
  /** 'YYYY-MM-DD' */
  date: string;
  kg: number;
  note: string | null;
};

/**
 * Formulario corto de peso: fecha (hoy por defecto), kg y nota opcional.
 * La fecha usa la misma máscara DD/MM/AAAA del resto de la app.
 */
export function WeightForm({
  initial,
  saving,
  onSave,
}: {
  initial?: Weight;
  saving: boolean;
  onSave: (values: WeightFormValues) => void;
}) {
  const colors = useTheme();
  const router = useRouter();

  const [date, setDate] = useState(
    initial?.measuredAt ? formatDateInput(initial.measuredAt) : formatDateInput(todayISO()),
  );
  const [kg, setKg] = useState(initial?.kg != null ? String(initial.kg).replace('.', ',') : '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const parsedDate = parseDateInput(date);
    if (!parsedDate) {
      setError('La fecha debe tener el formato DD/MM/AAAA.');
      return;
    }
    const parsedKg = parseKgInput(kg);
    if (!parsedKg) {
      setError(
        `El peso debe estar entre ${KG_MIN} y ${KG_MAX} kg, con coma decimal si hace falta (ej. 7,5).`,
      );
      return;
    }
    setError(null);
    onSave({ date: parsedDate, kg: parsedKg, note: note.trim() || null });
  }

  return (
    <ThemedView style={styles.container}>
      {/* Fecha */}
      <ThemedText type="smallBold">Fecha</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
        value={date}
        onChangeText={(text) => setDate(maskDateInput(date, text))}
        placeholder="DD/MM/AAAA"
        placeholderTextColor={colors.textSecondary}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={10}
        returnKeyType="done"
        onSubmitEditing={() => Keyboard.dismiss()}
      />

      {/* Peso */}
      <ThemedText type="smallBold">Peso (kg)</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
        value={kg}
        onChangeText={(text) => setKg(text.replace(/[^0-9.,]/g, ''))}
        placeholder="Ej. 7,5"
        placeholderTextColor={colors.textSecondary}
        inputMode="decimal"
        maxLength={7}
        returnKeyType="done"
        onSubmitEditing={() => Keyboard.dismiss()}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Acepta coma o punto: 7,5 y 7.5 valen igual.
      </ThemedText>

      {/* Nota */}
      <ThemedText type="smallBold">Nota (opcional)</ThemedText>
      <TextInput
        style={[
          styles.input,
          styles.note,
          { backgroundColor: colors.backgroundElement, color: colors.text },
        ]}
        value={note}
        onChangeText={setNote}
        placeholder="Ej. control anual en el veterinario"
        placeholderTextColor={colors.textSecondary}
        multiline
        maxLength={200}
      />

      {error && (
        <ThemedText type="small" style={{ color: colors.danger }}>
          {error}
        </ThemedText>
      )}

      {/* Acciones */}
      <ThemedView style={styles.buttonRow}>
        <Button label="Cancelar" variant="secondary" onPress={() => router.back()} disabled={saving} />
        <Button label="Guardar" variant="primary" onPress={submit} busy={saving} />
      </ThemedView>
      {initial?.kg != null && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.current}>
          Valor actual: {formatKg(initial.kg)}
        </ThemedText>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
    padding: 16,
  },
  input: {
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  note: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  current: {
    marginTop: 4,
  },
});
