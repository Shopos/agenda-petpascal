import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WeightForm, type WeightFormValues } from '@/components/weight-form';
import { deleteWeight, updateWeight } from '@/db/weights';
import { useWeight } from '@/hooks/use-weights';

export default function EditWeightScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const weight = useWeight(id);
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  if (!weight) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Esta medición no existe.</ThemedText>
      </ThemedView>
    );
  }

  function onSave(values: WeightFormValues) {
    if (!weight || saving) return;
    setSaving(true);
    try {
      updateWeight(weight.id, {
        petId: weight.petId,
        measuredAt: values.date,
        kg: values.kg,
        note: values.note,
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
    if (!weight) return;
    Alert.alert(
      'Eliminar peso',
      `¿Eliminar la medición del ${weight.measuredAt}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            deleteWeight(weight.id);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ThemedView style={styles.flex}>
          <WeightForm initial={weight} saving={saving} onSave={onSave} />
          <ThemedView style={styles.deleteSection}>
            <Button
              label="Eliminar medición"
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
  deleteSection: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
});
