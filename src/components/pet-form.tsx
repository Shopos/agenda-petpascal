import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDateInput, maskDateInput, parseDateInput } from '@/lib/date-input';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { SPECIES, SPECIES_EMOJI, SPECIES_LABELS, type Pet, type Sex, type Species } from '@/types';

/** Estado de la foto tal y como lo maneja el formulario. */
export type PetFormPhoto = {
  /** Foto ya persistente (solo tiene sentido en edición). */
  existingUri: string | null;
  /** Foto recién elegida, aún en la caché del sistema. */
  pickedUri: string | null;
  /** El usuario eliminó la foto que tenía la mascota. */
  removeExisting: boolean;
};

export type PetFormValues = {
  name: string;
  species: Species;
  breed: string;
  birthdate: string | null;
  sex: Sex | null;
  notes: string;
};

export function PetForm({
  initial,
  saving,
  onSave,
}: {
  initial?: Pet;
  saving: boolean;
  onSave: (values: PetFormValues, photo: PetFormPhoto) => void;
}) {
  const colors = useTheme();
  const router = useRouter();

  const [name, setName] = useState(initial?.name ?? '');
  const [species, setSpecies] = useState<Species>(initial?.species ?? 'perro');
  const [breed, setBreed] = useState(initial?.breed ?? '');
  const [birthdate, setBirthdate] = useState(
    initial?.birthdate ? formatDateInput(initial.birthdate) : '',
  );
  const [sex, setSex] = useState<Sex | null>(initial?.sex ?? null);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [photo, setPhoto] = useState<PetFormPhoto>({
    existingUri: initial?.photoUri ?? null,
    pickedUri: null,
    removeExisting: false,
  });
  const [error, setError] = useState<string | null>(null);

  const shownPhotoUri =
    photo.pickedUri ?? (photo.removeExisting ? null : photo.existingUri);

  async function pickPhoto() {
    const result = await launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;
    setPhoto((current) => ({
      existingUri: current.existingUri,
      pickedUri: asset.uri,
      removeExisting: false,
    }));
  }

  function clearPhoto() {
    setPhoto((current) => ({
      existingUri: current.existingUri,
      pickedUri: null,
      removeExisting: true,
    }));
  }

  function submit() {
    if (!name.trim()) {
      setError('El nombre es obligatorio.');
      return;
    }
    const parsedBirthdate = birthdate ? parseDateInput(birthdate) : null;
    if (birthdate && !parsedBirthdate) {
      setError('La fecha debe tener el formato DD/MM/AAAA.');
      return;
    }
    setError(null);
    onSave(
      { name, species, breed, birthdate: parsedBirthdate, sex, notes },
      photo,
    );
  }

  return (
    <ThemedView style={styles.container}>
      {/* Foto */}
      <ThemedView style={styles.photoRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shownPhotoUri ? 'Cambiar foto de la mascota' : 'Añadir foto de la mascota'}
          onPress={pickPhoto}
          style={[styles.avatar, { backgroundColor: colors.backgroundElement }]}>
          {shownPhotoUri ? (
            <Image source={{ uri: shownPhotoUri }} style={styles.avatarImage} contentFit="cover" />
          ) : (
            <ThemedText type="title">{SPECIES_EMOJI[species]}</ThemedText>
          )}
        </Pressable>
        <ThemedView style={styles.photoActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shownPhotoUri ? 'Cambiar foto' : 'Añadir foto'}
            style={styles.linkButton}
            onPress={pickPhoto}>
            <ThemedText type="linkPrimary">
              {shownPhotoUri ? 'Cambiar foto' : 'Añadir foto'}
            </ThemedText>
          </Pressable>
          {shownPhotoUri && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quitar foto"
              style={styles.linkButton}
              onPress={clearPhoto}>
              <ThemedText type="linkPrimary" themeColor="textSecondary">
                Quitar foto
              </ThemedText>
            </Pressable>
          )}
        </ThemedView>
      </ThemedView>

      {/* Nombre */}
      <ThemedText type="smallBold">Nombre *</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
        value={name}
        onChangeText={setName}
        placeholder="Ej. Rocío"
        placeholderTextColor={colors.textSecondary}
        maxLength={40}
      />

      {/* Especie */}
      <ThemedText type="smallBold">Especie</ThemedText>
      <ThemedView style={styles.chipRow}>
        {SPECIES.map((value) => (
          <Chip
            key={value}
            label={SPECIES_LABELS[value]}
            active={species === value}
            onPress={() => setSpecies(value)}
          />
        ))}
      </ThemedView>

      {/* Sexo */}
      <ThemedText type="smallBold">Sexo</ThemedText>
      <ThemedView style={styles.chipRow}>
        {(['M', 'H'] as Sex[]).map((value) => (
          <Chip
            key={value}
            label={value === 'M' ? 'Macho' : 'Hembra'}
            active={sex === value}
            onPress={() => setSex(value)}
          />
        ))}
        <Chip label="—" active={sex === null} onPress={() => setSex(null)} />
      </ThemedView>

      {/* Raza y nacimiento */}
      <ThemedText type="smallBold">Raza (opcional)</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
        value={breed}
        onChangeText={setBreed}
        placeholder="Ej. Galgo"
        placeholderTextColor={colors.textSecondary}
        maxLength={40}
      />

      <ThemedText type="smallBold">Fecha de nacimiento (opcional)</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
        value={birthdate}
        onChangeText={(text) => setBirthdate(maskDateInput(birthdate, text))}
        placeholder="DD/MM/AAAA"
        placeholderTextColor={colors.textSecondary}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={10}
        returnKeyType="done"
        onSubmitEditing={() => Keyboard.dismiss()}
      />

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
        placeholder="Carácter, alergias, chip…"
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
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 8,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  photoActions: {
    gap: 4,
  },
  linkButton: {
    paddingVertical: 4,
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
