import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { PetForm, type PetFormPhoto, type PetFormValues } from '@/components/pet-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { softDeletePet, updatePet } from '@/db/pets';
import { Button } from '@/components/button';
import { usePet } from '@/hooks/use-pets';
import { deletePetPhoto, savePetPhoto } from '@/lib/photos';
import { syncAllNotifications } from '@/lib/notify';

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
      const base = {
        name: values.name,
        species: values.species,
        breed: values.breed || null,
        birthdate: values.birthdate,
        sex: values.sex,
        notes: values.notes || null,
      };

      if (photo.pickedUri) {
        let savedName: string | null = null;
        try {
          savedName = await savePetPhoto(photo.pickedUri);
        } catch (error) {
          console.warn('No se pudo guardar la foto nueva:', error);
          Alert.alert('Foto no guardada', 'Se conservó la foto anterior.');
          savedName = null;
        }

        if (savedName) {
          try {
            updatePet(pet.id, { ...base, photoUri: savedName });
            deletePetPhoto(pet.photoUri);
          } catch (error) {
            deletePetPhoto(savedName);
            throw error;
          }
        } else {
          // Sin foto nueva: conservar la actual (puede ser URI absoluta heredada).
          updatePet(pet.id, { ...base, photoUri: pet.photoUri });
        }
      } else if (photo.removeExisting) {
        updatePet(pet.id, { ...base, photoUri: null });
        deletePetPhoto(pet.photoUri);
      } else {
        updatePet(pet.id, { ...base, photoUri: pet.photoUri });
      }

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
      `¿Seguro que quieres eliminar a ${pet.name}? Se borrarán también sus eventos, medicación, pesos y su foto.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            const previous = softDeletePet(pet.id);
            if (previous) {
              deletePetPhoto(previous.photoUri);
              void syncAllNotifications();
            }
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
          <Button
            label="Eliminar mascota"
            variant="danger"
            onPress={confirmDelete}
            disabled={saving}
          />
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
  },
});
