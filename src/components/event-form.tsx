import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet, TextInput } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDateInput, formatTimeInput, maskDateInput, maskTimeInput, parseDateInput, parseTimeInput } from '@/lib/date-input';
import {
  EVENT_KINDS,
  EVENT_KIND_META,
  RECURRENCES,
  RECURRENCE_LABELS,
  type EventKind,
  type Pet,
  type PetEvent,
  type Recurrence,
} from '@/types';

export type EventFormValues = {
  petId: string;
  kind: EventKind;
  title: string;
  /** Fecha 'YYYY-MM-DD' + hora opcional 'HH:mm' (se combinan en startsAt). */
  date: string;
  time: string;
  recurrence: Recurrence | null;
  notes: string;
  /** Costo en pesos CLP enteros. */
  cost: number | null;
};

const COST_RE = /^[0-9][0-9.,]*$/;

export function EventForm({
  pets,
  initialPetId,
  initial,
  lockedPet,
  saving,
  onSave,
}: {
  pets: Pet[];
  /** Mascota preseleccionada al crear (viene del detalle de mascota). */
  initialPetId?: string | null;
  /** Evento a editar; su mascota queda fija. */
  initial?: PetEvent;
  lockedPet?: boolean;
  saving: boolean;
  onSave: (values: EventFormValues) => void;
}) {
  const colors = useTheme();
  const router = useRouter();

  const [petId, setPetId] = useState(initial?.petId ?? initialPetId ?? pets[0]?.id ?? '');
  const [kind, setKind] = useState<EventKind>(initial?.kind ?? 'vet');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [date, setDate] = useState(
    initial?.startsAt ? formatDateInput(initial.startsAt.slice(0, 10)) : '',
  );
  const [time, setTime] = useState(
    initial?.startsAt.includes('T') ? formatTimeInput(initial.startsAt.slice(11, 16)) : '',
  );
  const [recurrence, setRecurrence] = useState<Recurrence | null>(
    initial?.recurrence ?? null,
  );
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [cost, setCost] = useState(
    initial?.cost != null ? String(initial.cost) : '',
  );
  const [error, setError] = useState<string | null>(null);

  const meta = EVENT_KIND_META[kind];

  function changeKind(next: EventKind) {
    setKind(next);
    const nextMeta = EVENT_KIND_META[next];
    if (nextMeta.allowsRecurrence && !recurrence && nextMeta.defaultRecurrence) {
      setRecurrence(nextMeta.defaultRecurrence);
    }
    if (!nextMeta.allowsRecurrence) {
      setRecurrence(null);
    }
    if (!nextMeta.allowsTime) {
      setTime('');
    }
  }

  function submit() {
    if (!petId) {
      setError('Elige una mascota.');
      return;
    }
    if (!title.trim() && !meta.defaultTitle) {
      setError('El título es obligatorio.');
      return;
    }
    const parsedDate = parseDateInput(date);
    if (!parsedDate) {
      setError('La fecha debe tener el formato DD/MM/AAAA.');
      return;
    }
    const parsedTime = meta.allowsTime && time ? parseTimeInput(time) : null;
    if (meta.allowsTime && time && !parsedTime) {
      setError('La hora debe estar entre 00:00 y 23:59.');
      return;
    }
    if (cost && !COST_RE.test(cost.trim())) {
      setError('El costo debe ser un número entero, p. ej. 1500.');
      return;
    }
    setError(null);
    const effectiveTitle = title.trim() || meta.defaultTitle;
    // '1.500' o '1,500' → 1500 (CLP no usa decimales).
    const parsedCost = cost.trim()
      ? Math.round(Number(cost.trim().replace(/[.,]/g, '')))
      : null;
    onSave({
      petId,
      kind,
      title: effectiveTitle,
      date: parsedDate,
      time: parsedTime ?? '',
      recurrence: meta.allowsRecurrence ? recurrence : null,
      notes,
      cost: parsedCost,
    });
  }

  return (
    <ThemedView style={styles.container}>
      {/* Mascota */}
      <ThemedText type="smallBold">Mascota</ThemedText>
      {lockedPet ? (
        <ThemedText>
          {pets.find((p) => p.id === petId)?.name ?? '—'}
        </ThemedText>
      ) : (
        <ThemedView style={styles.chipRow}>
          {pets.map((pet) => (
            <Chip key={pet.id} label={pet.name} active={petId === pet.id} onPress={() => setPetId(pet.id)} />
          ))}
        </ThemedView>
      )}

      {/* Tipo */}
      <ThemedText type="smallBold">Tipo</ThemedText>
      <ThemedView style={styles.chipRow}>
        {EVENT_KINDS.map((value) => (
          <Chip
            key={value}
            label={`${EVENT_KIND_META[value].emoji} ${EVENT_KIND_META[value].label}`}
            active={kind === value}
            onPress={() => changeKind(value)}
          />
        ))}
      </ThemedView>

      {/* Título */}
      <ThemedText type="smallBold">Título</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
        value={title}
        onChangeText={setTitle}
        placeholder={meta.defaultTitle}
        placeholderTextColor={colors.textSecondary}
        maxLength={60}
      />

      {/* Fecha y hora */}
      <ThemedText type="smallBold">Fecha *</ThemedText>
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

      {meta.allowsTime && (
        <>
          <ThemedText type="smallBold">Hora (opcional)</ThemedText>
          <TextInput
            style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
            value={time}
            onChangeText={(text) => setTime(maskTimeInput(time, text))}
            placeholder="HH:MM"
            placeholderTextColor={colors.textSecondary}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={5}
            returnKeyType="done"
            onSubmitEditing={() => Keyboard.dismiss()}
          />
          <ThemedText type="small" themeColor="textSecondary">
            24 h, sin dos puntos: escribe 0930 → 09:30 o 1230 → 12:30.
          </ThemedText>
        </>
      )}

      {/* Recurrencia */}
      {meta.allowsRecurrence && (
        <>
          <ThemedText type="smallBold">Se repite</ThemedText>
          <ThemedView style={styles.chipRow}>
            <Chip
              label="No"
              active={recurrence === null}
              onPress={() => setRecurrence(null)}
            />
            {RECURRENCES.map((value) => (
              <Chip
                key={value}
                label={RECURRENCE_LABELS[value]}
                active={recurrence === value}
                onPress={() => setRecurrence(value)}
                variant="accent"
              />
            ))}
          </ThemedView>
        </>
      )}

      {/* Costo (solo citas vet) */}
      {meta.allowsCost && (
        <>
          <ThemedText type="smallBold">Costo (opcional)</ThemedText>
          <TextInput
            style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
            value={cost}
            onChangeText={(text) => setCost(text.replace(/[^0-9.,]/g, ''))}
            placeholder="Ej. 1500"
            placeholderTextColor={colors.textSecondary}
            keyboardType="number-pad"
            inputMode="numeric"
            returnKeyType="done"
            onSubmitEditing={() => Keyboard.dismiss()}
          />
        </>
      )}

      {/* Notas */}
      <ThemedText type="smallBold">Notas (opcional)</ThemedText>
      <TextInput
        style={[
          styles.input,
          styles.notes,
          { backgroundColor: colors.backgroundElement, color: colors.text },
        ]}
        value={notes}
        onChangeText={setNotes}
        placeholder="Detalles de la visita, lote de la vacuna…"
        placeholderTextColor={colors.textSecondary}
        multiline
        maxLength={500}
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
  notes: {
    minHeight: 80,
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
