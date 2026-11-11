import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { usePets } from '@/hooks/use-pets';
import { useRouter } from 'expo-router';

/**
 * Vista "Hoy". En la Fase 1 se convertirá en la agenda del día
 * (eventos y medicación vencida). Por ahora resume el estado de la app.
 */
export default function TodayScreen() {
  const router = useRouter();
  const pets = usePets();
  const today = format(new Date(), "EEEE, d 'de' MMMM 'de' yyyy", { locale: es });

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="subtitle" style={styles.capitalize}>
          {today}
        </ThemedText>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="title" themeColor="primary">
            {pets.length}
          </ThemedText>
          <ThemedText>
            {pets.length === 1 ? 'mascota en tu agenda' : 'mascotas en tu agenda'}
          </ThemedText>
        </ThemedView>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">Agenda del día</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Eventos, vacunas y medicación del día llegarán en la Fase 1.
          </ThemedText>
        </ThemedView>

        {pets.length === 0 && (
          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="smallBold">Empieza añadiendo una mascota</ThemedText>
            <Pressable onPress={() => router.push('/mascota/nueva')}>
              <ThemedText type="linkPrimary">Ir a Mascotas →</ThemedText>
            </Pressable>
          </ThemedView>
        )}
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
    padding: 16,
    gap: 16,
  },
  capitalize: {
    textTransform: 'capitalize',
  },
  card: {
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
});
