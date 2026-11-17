import { useRouter, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { EventForm, type EventFormValues } from '@/components/event-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { createEvent } from '@/db/events';
import { syncAllNotifications } from '@/lib/notify';
import { usePets } from '@/hooks/use-pets';

export default function NewEventScreen() {
  const router = useRouter();
  const { petId } = useLocalSearchParams<{ petId?: string }>();
  const pets = usePets();
  const [saving, setSaving] = useState(false);

  if (pets.length === 0) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">
          Añade primero una mascota para poder crear eventos.
        </ThemedText>
      </ThemedView>
    );
  }

  async function onSave(values: EventFormValues) {
    if (saving) return;
    setSaving(true);
    try {
      createEvent({
        petId: values.petId,
        kind: values.kind,
        title: values.title,
        startsAt: values.time ? `${values.date}T${values.time}` : values.date,
        recurrence: values.recurrence,
        notes: values.notes || null,
        cost: values.cost,
      });
      router.back();
      void syncAllNotifications();
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudo guardar el evento. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.flex}>
        <ThemedView style={styles.flex}>
          <EventForm
            pets={pets}
            initialPetId={petId ?? null}
            saving={saving}
            onSave={onSave}
          />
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
