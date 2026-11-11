import { isValid, parseISO } from 'date-fns';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { SPECIES, SPECIES_LABELS, type Pet, type Sex, type Species } from '@/types';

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

const SPECIES_EMOJI: Record<Species, string> = {
  perro: '🐶',
  gato: '🐱',
  ave: '🐦',
  otro: '🐾',
};

const BIRTHDATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
  const [birthdate, setBirthdate] = useState(initial?.birthdate ?? '');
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
    if (birthdate && !(BIRTHDATE_RE.test(birthdate) && isValid(parseISO(birthdate)))) {
      setError('La fecha debe tener el formato AAAA-MM-DD.');
      return;
    }
    setError(null);
    onSave(
      { name, species, breed, birthdate: birthdate || null, sex, notes },      photo,
    );
  }

  return (
    <ThemedView style={styles.container}>
      {/* Foto */}
      <ThemedView style={styles.photoRow}>
        <Pressable
          onPress={shownPhotoUri ? undefined : pickPhoto}
          style={[styles.avatar, { backgroundColor: colors.backgroundElement }]}>
          {shownPhotoUri ? (
            <Image source={{ uri: shownPhotoUri }} style={styles.avatarImage} contentFit="cover" />
          ) : (
            <ThemedText type="title">{SPECIES_EMOJI[species]}</ThemedText>
          )}
        </Pressable>
        <ThemedView style={styles.photoActions}>
          <Pressable style={styles.linkButton} onPress={pickPhoto}>
            <ThemedText type="linkPrimary">
              {shownPhotoUri ? 'Cambiar foto' : 'Añadir foto'}
            </ThemedText>
          </Pressable>
          {shownPhotoUri && (
            <Pressable style={styles.linkButton} onPress={clearPhoto}>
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
        onChangeText={(text) => setBirthdate(text.replace(/[^0-9-]/g, '').slice(0, 10))}
        placeholder="AAAA-MM-DD"
        placeholderTextColor={colors.textSecondary}
        keyboardType="numbers-and-punctuation"
        inputMode="numeric"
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
        <ThemedText type="small" style={styles.error}>
          {error}
        </ThemedText>
      )}

      {/* Acciones */}
      <ThemedView style={styles.buttonRow}>
        <Pressable
          style={[styles.button, styles.secondaryButton, { borderColor: colors.textSecondary }]}
          onPress={() => router.back()}
          disabled={saving}>
          <ThemedText>Cancelar</ThemedText>
        </Pressable>
        <Pressable
          style={[styles.button, styles.primaryButton, { backgroundColor: colors.text }]}
          onPress={submit}
          disabled={saving}>
          {saving ? (
            <ActivityIndicator color={colors.background} />
          ) : (
            <ThemedText style={[styles.primaryButtonText, { color: colors.background }]}>
              Guardar
            </ThemedText>
          )}
        </Pressable>
      </ThemedView>
    </ThemedView>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        active
          ? { backgroundColor: colors.text, borderColor: colors.text }
          : { backgroundColor: 'transparent', borderColor: colors.textSecondary },
      ]}>
      <ThemedText
        type="small"
        style={active ? { color: colors.background } : { color: colors.textSecondary }}>
        {label}
      </ThemedText>
    </Pressable>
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
    borderRadius: 10,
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
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  button: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  secondaryButton: {
    borderWidth: 1,
  },
  primaryButton: {},
  primaryButtonText: {
    fontWeight: '700',
  },
  error: {
    color: '#d0342c',
    marginTop: 4,
  },
});
