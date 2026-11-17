import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  MedicationForm,
  type MedicationFormValues,
} from '@/components/medication-form';
import { createMedication } from '@/db/medications';
import { syncAllNotifications } from '@/lib/notify';

import { usePet } from '@/hooks/use-pets';

export default function NewMedicationScreen() {
  const router = useRouter();
  const { petId } = useLocalSearchParams<{ petId?: string }>();
  const pet = usePet(petId ?? '');
  const [saving, setSaving] = useState(false);

  if (!pet) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Esta mascota no existe.</ThemedText>
      </ThemedView>
    );
  }

  function onSave(values: MedicationFormValues) {
    if (saving) return;
    setSaving(true);
    try {
      createMedication({
        petId: pet!.id,
        name: values.name,
        dose: values.dose,
        startsOn: values.startsOn,
        endsOn: values.endsOn,
        times: values.times,
        notes: values.notes,
      });
      router.back();
      void syncAllNotifications();
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudo guardar la medicación. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.flex}>
        <ThemedView style={styles.flex}>
          <MedicationForm saving={saving} onSave={onSave} />
        </ThemedView>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
});
