import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { EventForm, type EventFormValues } from '@/components/event-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { softDeleteEvent, updateEvent } from '@/db/events';
import { syncAllNotifications } from '@/lib/notify';
import { usePets } from '@/hooks/use-pets';
import { useEvent } from '@/hooks/use-events';

export default function EditEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const event = useEvent(id);
  const pets = usePets();
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  if (!event) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Este evento no existe.</ThemedText>
      </ThemedView>
    );
  }

  async function onSave(values: EventFormValues) {
    if (!event || saving) return;
    setSaving(true);
    try {
      updateEvent(event.id, {
        petId: event.petId,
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
      Alert.alert('Error', 'No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!event) return;
    Alert.alert('Eliminar evento', `¿Seguro que quieres eliminar "${event.title}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          softDeleteEvent(event.id);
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
          <EventForm
            pets={pets}
            initial={event}
            lockedPet
            saving={saving}
            onSave={onSave}
          />
          <ThemedView style={styles.deleteSection}>
            <Button
              label="Eliminar evento"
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
  },
  deleteSection: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
});
