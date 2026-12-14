import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';

import { PetForm, type PetFormPhoto, type PetFormValues } from '@/components/pet-form';
import { ThemedView } from '@/components/themed-view';
import { createPet, updatePet } from '@/db/pets';
import { deletePetPhoto, savePetPhoto } from '@/lib/photos';

export default function NewPetScreen() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function onSave(values: PetFormValues, photo: PetFormPhoto) {
    if (saving) return;
    setSaving(true);
    try {
      const input = {
        name: values.name,
        species: values.species,
        breed: values.breed || null,
        birthdate: values.birthdate,
        sex: values.sex,
        photoUri: null as string | null,
        notes: values.notes || null,
      };
      const pet = createPet(input);

      if (photo.pickedUri) {
        let savedName: string | null = null;
        try {
          savedName = await savePetPhoto(photo.pickedUri);
          updatePet(pet.id, { ...input, photoUri: savedName });
        } catch (error) {
          console.warn('No se pudo guardar la foto:', error);
          if (savedName) deletePetPhoto(savedName);
          Alert.alert(
            'Foto no guardada',
            'La mascota se creó correctamente, pero la foto no se pudo guardar.',
          );
        }
      }
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudo guardar la mascota. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ThemedView style={styles.flex}>
        <PetForm saving={saving} onSave={onSave} />
      </ThemedView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
