import { useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EventCard } from '@/components/event-card';
import { MedicationCard } from '@/components/medication-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { markEventDone } from '@/db/events';
import { syncAllNotifications } from '@/lib/notify';
import { medicationsOnDay } from '@/db/medications';
import { usePets } from '@/hooks/use-pets';
import { useTodayEvents } from '@/hooks/use-events';
import { useActiveMedications } from '@/hooks/use-medications';
import { todayISO } from '@/lib/dates';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { PetEvent } from '@/types';

/**
 * La agenda del día: vencidos, hoy y próximos 7 días.
 * Completar un evento con recurrencia genera automáticamente la siguiente
 * ocurrencia (la crea markEventDone).
 */
export default function TodayScreen() {
  const router = useRouter();
  const { overdue, today, upcoming, refresh } = useTodayEvents();
  const pets = usePets();
  const petNames: Record<string, string> = {};
  for (const pet of pets) petNames[pet.id] = pet.name;

  const medications = useActiveMedications();
  const todaysMedications = medicationsOnDay(medications, todayISO());

  const empty =
    overdue.length === 0 && today.length === 0 && upcoming.length === 0 && todaysMedications.length === 0;

  function toggleDone(eventId: string) {
    try {
      markEventDone(eventId);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudo completar el evento.');
    }
    refresh();
    void syncAllNotifications();
  }

  function renderSection(title: string, events: PetEvent[]) {
    if (events.length === 0) return null;
    return (
      <ThemedView style={styles.section}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {title} ({events.length})
        </ThemedText>
        {events.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            petName={petNames[event.petId]}
            onOpen={() => router.push(`/evento/${event.id}/editar`)}
            onToggleDone={() => toggleDone(event.id)}
          />
        ))}
      </ThemedView>
    );
  }

  const todayLabel = format(new Date(), "EEEE, d 'de' MMMM", { locale: es });

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <ThemedText type="subtitle" style={styles.capitalize}>
            {todayLabel}
          </ThemedText>

          {empty && (
            <Card style={styles.emptyCard}>
              <ThemedText type="subtitle">🎉 Nada pendiente</ThemedText>
              <ThemedText themeColor="textSecondary">
                No hay vencidos, ni eventos hoy, ni en los próximos 7 días, ni medicación activa hoy.
              </ThemedText>
              <Button
                label="Añadir evento"
                onPress={() => router.push('/evento/nueva')}
                disabled={pets.length === 0}
              />
              {pets.length === 0 && (
                <ThemedText type="small" themeColor="textSecondary">
                  Primero añade una mascota en la pestaña Mascotas.
                </ThemedText>
              )}
            </Card>
          )}

          {renderSection('Vencidos', overdue)}
          {renderSection('Hoy', today)}
          {renderSection('Próximos 7 días', upcoming)}

          {todaysMedications.length > 0 && (
            <ThemedView style={styles.section}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                Medicación de hoy ({todaysMedications.length})
              </ThemedText>
              {todaysMedications.map((medication) => (
                <MedicationCard
                  key={medication.id}
                  medication={medication}
                  petName={pets.length > 1 ? petNames[medication.petId] : undefined}
                />
              ))}
            </ThemedView>
          )}

          {!empty && (
            <Button
              label="Añadir evento"
              onPress={() => router.push('/evento/nueva')}
              disabled={pets.length === 0}
            />
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scroll: {
    padding: 16,
    gap: 16,
  },
  capitalize: {
    textTransform: 'capitalize',
  },
  section: {
    gap: 8,
  },
  emptyCard: {
    gap: 12,
  },
});
