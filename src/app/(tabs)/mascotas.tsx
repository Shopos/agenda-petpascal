import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { usePets } from '@/hooks/use-pets';
import { useNextEvents } from '@/hooks/use-events';
import { formatAge, relativeDayLabel } from '@/lib/dates';
import { EVENT_KIND_META, SPECIES_EMOJI, SPECIES_LABELS, type Pet } from '@/types';

/**
 * Lista de mascotas. Cada tarjeta muestra el próximo evento pendiente
 * (vacuna, desparasitación, cita…) resaltado en el color de acento.
 * Tocar una tarjeta abre el detalle con el historial.
 */
export default function PetsScreen() {
  const router = useRouter();
  const colors = useTheme();
  const pets = usePets();
  const nextEvents = useNextEvents();

  function subtitleFor(pet: Pet): string {
    return [
      SPECIES_LABELS[pet.species],
      pet.breed,
      formatAge(pet.birthdate),
    ]
      .filter(Boolean)
      .join(' · ');
  }

  return (
    <ThemedView style={styles.container}>
      {pets.length === 0 ? (
        <ThemedView style={styles.empty}>
          <ThemedText type="title">🐾</ThemedText>
          <ThemedText type="subtitle">Sin mascotas todavía</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.emptyText}>
            Añade tu primera mascota para empezar su historial.
          </ThemedText>
          <Pressable
            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            onPress={() => router.push('/mascota/nueva')}>
            <ThemedText style={{ color: colors.onPrimary, fontWeight: '700' }}>
              Añadir mascota
            </ThemedText>
          </Pressable>
        </ThemedView>
      ) : (
        <FlatList
          data={pets}
          keyExtractor={(pet) => pet.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const next = nextEvents[item.id];
            return (
              <Pressable
                onPress={() => router.push(`/mascota/${item.id}`)}
                style={({ pressed }) => [
                  styles.item,
                  { backgroundColor: colors.backgroundElement, opacity: pressed ? 0.85 : 1 },
                ]}>
                {item.photoUri ? (
                  <Image source={{ uri: item.photoUri }} style={styles.avatar} contentFit="cover" />
                ) : (
                  <ThemedView type="backgroundSelected" style={[styles.avatar, styles.avatarFallback]}>
                    <ThemedText type="subtitle">{SPECIES_EMOJI[item.species]}</ThemedText>
                  </ThemedView>
                )}
                <ThemedView style={styles.itemText}>
                  <ThemedText type="default">{item.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {subtitleFor(item)}
                  </ThemedText>
                  {next ? (
                    <ThemedText type="small" themeColor="accent" numberOfLines={1}>
                      {`${EVENT_KIND_META[next.kind].emoji} ${next.title} · ${relativeDayLabel(next.startsAt) || next.startsAt}`}
                    </ThemedText>
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      Sin eventos próximos
                    </ThemedText>
                  )}
                </ThemedView>
                <ThemedText themeColor="textSecondary">›</ThemedText>
              </Pressable>
            );
          }}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    padding: 16,
    gap: 12,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radius.lg,
    padding: 12,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    flex: 1,
    gap: 2,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 32,
  },
  emptyText: {
    textAlign: 'center',
  },
  primaryButton: {
    marginTop: 12,
    borderRadius: Radius.md,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
});
