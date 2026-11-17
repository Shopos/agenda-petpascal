import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  formatDateInput,
  formatTimeInput,
  maskDateInput,
  maskTimeInput,
  parseDateInput,
  parseTimeInput,
} from '@/lib/date-input';
import { todayISO } from '@/lib/dates';
import { MAX_MEDICATION_TIMES, normalizeMedicationTimes } from '@/lib/medication';
import type { Medication } from '@/types';

export type MedicationFormValues = {
  name: string;
  dose: string;
  /** 'YYYY-MM-DD' */
  startsOn: string;
  /** 'YYYY-MM-DD' o null (sin fin). */
  endsOn: string | null;
  /** 1–3 horas 'HH:mm'. */
  times: string[];
  notes: string | null;
};

/**
 * Formulario de medicación pautada: nombre, dosis, periodo y 1–3 horas fijas.
 * Ligero a propósito: sin frecuencias complejas ni cálculos de mg.
 */
export function MedicationForm({
  initial,
  saving,
  onSave,
}: {
  initial?: Medication;
  saving: boolean;
  onSave: (values: MedicationFormValues) => void;
}) {
  const colors = useTheme();
  const router = useRouter();

  const [name, setName] = useState(initial?.name ?? '');
  const [dose, setDose] = useState(initial?.dose ?? '');
  const [startsOn, setStartsOn] = useState(
    initial ? formatDateInput(initial.startsOn) : formatDateInput(todayISO()),
  );
  const [endsOn, setEndsOn] = useState(
    initial?.endsOn ? formatDateInput(initial.endsOn) : '',
  );
  const [times, setTimes] = useState<string[]>(
    initial?.times.length ? initial.times.map(formatTimeInput) : [''],
  );
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const inputStyle = [styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }];

  function changeTime(index: number, text: string) {
    setTimes((current) =>
      current.map((value, i) => (i === index ? maskTimeInput(value, text) : value)),
    );
  }

  function addTimeRow() {
    setTimes((current) => (current.length < MAX_MEDICATION_TIMES ? [...current, ''] : current));
  }

  function removeTimeRow(index: number) {
    setTimes((current) => (current.length > 1 ? current.filter((_, i) => i !== index) : current));
  }

  function submit() {
    if (!name.trim()) {
      setError('El nombre del medicamento es obligatorio.');
      return;
    }
    if (!dose.trim()) {
      setError('La dosis es obligatoria (ej. 1 comprimido).');
      return;
    }
    const parsedStart = parseDateInput(startsOn);
    if (!parsedStart) {
      setError('La fecha de inicio debe tener el formato DD/MM/AAAA.');
      return;
    }
    const parsedEnd = endsOn.trim() ? parseDateInput(endsOn) : null;
    if (endsOn.trim() && !parsedEnd) {
      setError('La fecha de fin debe tener el formato DD/MM/AAAA.');
      return;
    }
    if (parsedEnd && parsedEnd < parsedStart) {
      setError('La fecha de fin no puede ser anterior al inicio.');
      return;
    }
    const parsedTimes = times.map(parseTimeInput);
    if (parsedTimes.some((time, i) => times[i].trim() && !time)) {
      setError('Las horas deben estar entre 00:00 y 23:59.');
      return;
    }
    const normalized = normalizeMedicationTimes(
      parsedTimes.filter((time): time is string => time != null),
    );
    if (!normalized) {
      setError(
        `Indica entre 1 y ${MAX_MEDICATION_TIMES} horas del día, sin repetir (ej. 08:00 y 20:00).`,
      );
      return;
    }
    setError(null);
    onSave({
      name: name.trim(),
      dose: dose.trim(),
      startsOn: parsedStart,
      endsOn: parsedEnd,
      times: normalized,
      notes: notes.trim() || null,
    });
  }

  return (
    <ThemedView style={styles.container}>
      {/* Nombre */}
      <ThemedText type="smallBold">Medicamento</ThemedText>
      <TextInput
        style={inputStyle}
        value={name}
        onChangeText={setName}
        placeholder="Ej. Amoxicilina"
        placeholderTextColor={colors.textSecondary}
        maxLength={60}
      />

      {/* Dosis */}
      <ThemedText type="smallBold">Dosis</ThemedText>
      <TextInput
        style={inputStyle}
        value={dose}
        onChangeText={setDose}
        placeholder="Ej. 1 comprimido · 0,5 ml"
        placeholderTextColor={colors.textSecondary}
        maxLength={60}
      />

      {/* Periodo */}
      <ThemedText type="smallBold">Desde *</ThemedText>
      <TextInput
        style={inputStyle}
        value={startsOn}
        onChangeText={(text) => setStartsOn(maskDateInput(startsOn, text))}
        placeholder="DD/MM/AAAA"
        placeholderTextColor={colors.textSecondary}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={10}
        returnKeyType="done"
        onSubmitEditing={() => Keyboard.dismiss()}
      />

      <ThemedText type="smallBold">Hasta (opcional)</ThemedText>
      <TextInput
        style={inputStyle}
        value={endsOn}
        onChangeText={(text) => setEndsOn(maskDateInput(endsOn, text))}
        placeholder="DD/MM/AAAA"
        placeholderTextColor={colors.textSecondary}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={10}
        returnKeyType="done"
        onSubmitEditing={() => Keyboard.dismiss()}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Sin fecha de fin, la pauta sigue activa hasta que la pauses o la borres.
      </ThemedText>

      {/* Horas fijas */}
      <ThemedText type="smallBold">Horas del día *</ThemedText>
      {times.map((time, index) => (
        <View key={index} style={styles.timeRow}>
          <TextInput
            style={[inputStyle, styles.timeInput]}
            value={time}
            onChangeText={(text) => changeTime(index, text)}
            placeholder="HH:MM"
            placeholderTextColor={colors.textSecondary}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={5}
            returnKeyType="done"
            onSubmitEditing={() => Keyboard.dismiss()}
            accessibilityLabel={`Hora ${index + 1}`}
          />
          {times.length > 1 && (
            <Pressable
              onPress={() => removeTimeRow(index)}
              hitSlop={8}
              accessibilityLabel={`Quitar hora ${index + 1}`}>
              <Ionicons name="close-circle-outline" size={22} color={colors.danger} />
            </Pressable>
          )}
        </View>
      ))}
      <ThemedText type="small" themeColor="textSecondary">
        Sin dos puntos: escribe 0930 → 09:30 o 1230 → 12:30.
      </ThemedText>
      {times.length < MAX_MEDICATION_TIMES && (
        <ThemedView style={styles.chipRow}>
          <Chip label="+ Añadir hora" active={false} onPress={addTimeRow} />
        </ThemedView>
      )}

      {/* Notas */}
      <ThemedText type="smallBold">Notas (opcional)</ThemedText>
      <TextInput
        style={[inputStyle, styles.notes]}
        value={notes}
        onChangeText={setNotes}
        placeholder="Ej. dar con comida"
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
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeInput: {
    flex: 1,
  },
  notes: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
});
