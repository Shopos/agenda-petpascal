import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  MedicationForm,
  type MedicationFormValues,
} from '@/components/medication-form';
import {
  setMedicationActive,
  softDeleteMedication,
  updateMedication,
} from '@/db/medications';
import { useMedication } from '@/hooks/use-medications';
import { syncAllNotifications } from '@/lib/notify';


export default function EditMedicationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const medication = useMedication(id);
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  if (!medication) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Esta medicación no existe.</ThemedText>
      </ThemedView>
    );
  }

  function onSave(values: MedicationFormValues) {
    if (!medication || saving) return;
    setSaving(true);
    try {
      updateMedication(medication.id, {
        petId: medication.petId,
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
      Alert.alert('Error', 'No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  function toggleActive() {
    if (!medication || saving) return;
    setSaving(true);
    try {
      setMedicationActive(medication.id, !medication.active);
      router.back();
      void syncAllNotifications();
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudo cambiar el estado.');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!medication) return;
    Alert.alert('Eliminar medicación', `¿Seguro que quieres eliminar "${medication.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          softDeleteMedication(medication.id);
          router.back();
          void syncAllNotifications();
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ThemedView style={styles.flex}>
          <MedicationForm initial={medication} saving={saving} onSave={onSave} />
          <ThemedView style={styles.extraSection}>
            <Button
              label={medication.active ? 'Pausar avisos' : 'Reactivar'}
              variant="secondary"
              onPress={toggleActive}
              disabled={saving}
            />
            <Button
              label="Eliminar medicación"
              variant="danger"
              onPress={confirmDelete}
              disabled={saving}
            />
          </ThemedView>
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
    padding: 24,
  },
  extraSection: {
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
});
