import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { EventCard } from '@/components/event-card';
import { MedicationSection } from '@/components/medication-section';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WeightSection } from '@/components/weight-section';
import { markEventDone } from '@/db/events';
import { syncAllNotifications } from '@/lib/notify';
import { useTheme } from '@/hooks/use-theme';
import { usePet } from '@/hooks/use-pets';
import { usePetEvents } from '@/hooks/use-events';
import { usePetMedications } from '@/hooks/use-medications';
import { usePetWeights } from '@/hooks/use-weights';
import { formatAge } from '@/lib/dates';
import {
  EVENT_KINDS,
  EVENT_KIND_META,
  SPECIES_EMOJI,
  SPECIES_LABELS,
  type EventKind,
  type PetEvent,
} from '@/types';

/** Detalle de mascota: perfil + historial completo con filtro por tipo. */
export default function PetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pet = usePet(id);
  const router = useRouter();
  const colors = useTheme();
  const { events, refresh } = usePetEvents(id);
  const { weights, refresh: refreshWeights } = usePetWeights(id);
  const { medications } = usePetMedications(id);
  const [filter, setFilter] = useState<EventKind | 'all'>('all');

  if (!pet) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Esta mascota no existe.</ThemedText>
      </ThemedView>
    );
  }

  const filtered =
    filter === 'all' ? events : events.filter((event) => event.kind === filter);

  const presentKinds = new Set<EventKind>(events.map((event) => event.kind));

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

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: pet.name }} />

      <FlatList
        data={filtered}
        keyExtractor={(event: PetEvent) => event.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <ThemedView style={styles.header}>
            {/* Perfil */}
            <ThemedView style={styles.profile}>
              {pet.photoUri ? (
                <Image source={{ uri: pet.photoUri }} style={styles.avatar} contentFit="cover" />
              ) : (
                <ThemedView
                  type="backgroundElement"
                  style={[styles.avatar, styles.avatarFallback]}>
                  <ThemedText type="title">{SPECIES_EMOJI[pet.species]}</ThemedText>
                </ThemedView>
              )}
              <ThemedView style={styles.profileText}>
                <ThemedText type="subtitle">{pet.name}</ThemedText>
                <ThemedText themeColor="textSecondary">
                  {[
                    SPECIES_LABELS[pet.species],
                    pet.breed,
                    formatAge(pet.birthdate),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </ThemedText>
              </ThemedView>
              <Pressable
                onPress={() => router.push(`/mascota/${pet.id}/editar`)}
                hitSlop={8}
                accessibilityLabel={`Editar ${pet.name}`}>
                <Ionicons name="pencil" size={22} color={colors.textSecondary} />
              </Pressable>
            </ThemedView>

            {pet.notes && (
              <ThemedText type="small" themeColor="textSecondary">
                {pet.notes}
              </ThemedText>
            )}

            {/* Peso (dato casual: registro manual, sin recordatorios) */}
            <WeightSection petId={pet.id} weights={weights} refresh={refreshWeights} />

            {/* Medicación pautada (ayuda ligera, sin seguimiento de tomas) */}
            <MedicationSection petId={pet.id} medications={medications} />

            {/* Acciones */}
            <Button
              label="Añadir evento"
              onPress={() => router.push(`/evento/nueva?petId=${pet.id}`)}
            />

            {/* Filtros por tipo (solo los que tienen eventos) */}
            {events.length > 0 && (
              <ThemedView style={styles.chipRow}>
                <Chip label="Todos" active={filter === 'all'} onPress={() => setFilter('all')} />
                {EVENT_KINDS.filter((kind) => presentKinds.has(kind)).map((kind) => (
                  <Chip
                    key={kind}
                    label={`${EVENT_KIND_META[kind].emoji} ${EVENT_KIND_META[kind].label}`}
                    active={filter === kind}
                    onPress={() => setFilter(kind)}
                  />
                ))}
              </ThemedView>
            )}
          </ThemedView>
        }
        renderItem={({ item }) => (
          <EventCard
            event={item}
            onOpen={() => router.push(`/evento/${item.id}/editar`)}
            onToggleDone={item.doneAt ? undefined : () => toggleDone(item.id)}
          />
        )}
        ListEmptyComponent={
          <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
            {events.length === 0
              ? 'Aún no hay eventos. Añade el primero (vacuna, desparasitación, cita vet…).'
              : 'No hay eventos de este tipo.'}
          </ThemedText>
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    padding: 16,
    gap: 12,
  },
  header: {
    gap: 12,
    marginBottom: 4,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 16,
  },
});
