import { useRouter, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet } from 'react-native';

import { PetForm, type PetFormPhoto, type PetFormValues } from '@/components/pet-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { softDeletePet, updatePet } from '@/db/pets';
import { usePet } from '@/hooks/use-pets';
import { deletePetPhoto, savePetPhoto } from '@/lib/photos';

export default function EditPetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pet = usePet(id);
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  if (!pet) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Esta mascota no existe.</ThemedText>
      </ThemedView>
    );
  }

  async function onSave(values: PetFormValues, photo: PetFormPhoto) {
    if (!pet || saving) return;
    setSaving(true);
    try {
      let photoUri = pet.photoUri;

      if (photo.pickedUri) {
        try {
          photoUri = await savePetPhoto(photo.pickedUri, pet.id);
        } catch (error) {
          console.warn('No se pudo guardar la foto nueva:', error);
          Alert.alert('Foto no guardada', 'Se conservó la foto anterior.');
        }
      } else if (photo.removeExisting) {
        deletePetPhoto(pet.photoUri);
        photoUri = null;
      }

      updatePet(pet.id, {
        name: values.name,
        species: values.species,
        breed: values.breed || null,
        birthdate: values.birthdate,
        sex: values.sex,
        photoUri,
        notes: values.notes || null,
      });
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!pet) return;
    Alert.alert(
      'Eliminar mascota',
      `¿Seguro que quieres eliminar a ${pet.name}? Saldrá de la agenda y se borrará su foto.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            const previous = softDeletePet(pet.id);
            if (previous) deletePetPhoto(previous.photoUri);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.scroll}>
        <PetForm initial={pet} saving={saving} onSave={onSave} />

        <ThemedView style={styles.deleteSection}>
          <Pressable style={[styles.deleteButton, { borderColor: '#d0342c' }]} onPress={confirmDelete}>
            <ThemedText style={{ color: '#d0342c', fontWeight: '700' }}>Eliminar mascota</ThemedText>
          </Pressable>
        </ThemedView>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingBottom: 32,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteSection: {
    paddingHorizontal: 16,
    gap: 6,
  },
  deleteButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
});
