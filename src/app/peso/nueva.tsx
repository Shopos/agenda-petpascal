import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WeightForm, type WeightFormValues } from '@/components/weight-form';
import { createWeight } from '@/db/weights';
import { usePet } from '@/hooks/use-pets';

export default function NewWeightScreen() {
  const router = useRouter();
  const { petId } = useLocalSearchParams<{ petId?: string }>();
  const pet = usePet(petId ?? '');
  const [saving, setSaving] = useState(false);

  if (!pet) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">
          Esta mascota no existe.
        </ThemedText>
      </ThemedView>
    );
  }

  function onSave(values: WeightFormValues) {
    if (saving) return;
    setSaving(true);
    try {
      createWeight({
        petId: pet!.id,
        measuredAt: values.date,
        kg: values.kg,
        note: values.note,
      });
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudo guardar el peso. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.flex}>
        <ThemedView style={styles.flex}>
          <WeightForm saving={saving} onSave={onSave} />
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
