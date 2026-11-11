import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';
import { usePets } from '@/hooks/use-pets';
import { SPECIES_LABELS, type Pet, type Species } from '@/types';

const SPECIES_EMOJI: Record<Species, string> = {
  perro: '🐶',
  gato: '🐱',
  ave: '🐦',
  otro: '🐾',
};

/** Formato de fecha corto para la lista: "12/03/2021". */
function shortDate(iso: string | null): string | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

export default function PetsScreen() {
  const router = useRouter();
  const colors = useTheme();
  const pets = usePets();

  function subtitleFor(pet: Pet): string {
    const parts: string[] = [];
    if (pet.breed) parts.push(pet.breed);
    const born = shortDate(pet.birthdate);
    if (born) parts.push(`Nac. ${born}`);
    return parts.length > 0 ? parts.join(' · ') : SPECIES_LABELS[pet.species];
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
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/mascota/${item.id}/editar`)}
              style={[styles.item, { backgroundColor: colors.backgroundElement }]}>
              {item.photoUri ? (
                <Image source={{ uri: item.photoUri }} style={styles.avatar} contentFit="cover" />
              ) : (
                <ThemedView style={[styles.avatar, styles.avatarFallback]}>
                  <ThemedText type="subtitle">{SPECIES_EMOJI[item.species]}</ThemedText>
                </ThemedView>
              )}
              <ThemedView style={styles.itemText}>
                <ThemedText type="default">{item.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {subtitleFor(item)}
                </ThemedText>
              </ThemedView>
              <ThemedText themeColor="textSecondary">›</ThemedText>
            </Pressable>
          )}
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
    borderRadius: 16,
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
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
});
