import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import { Pressable } from 'react-native';

import { useTheme } from '@/hooks/use-theme';


export default function TabsLayout() {
  const colors = useTheme();
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '600' },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hoy',
          tabBarIcon: ({ color, size }) => <Ionicons name="today" size={size} color={String(color)} />,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Añadir evento"
              onPress={() => router.push('/evento/nueva')}
              style={{ paddingHorizontal: 12 }}>
              <Ionicons name="add-circle" size={28} color={colors.primary} />
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen
        name="mascotas"
        options={{
          title: 'Mascotas',
          tabBarIcon: ({ color, size }) => <Ionicons name="paw" size={size} color={String(color)} />,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Añadir mascota"
              onPress={() => router.push('/mascota/nueva')}
              style={{ paddingHorizontal: 12 }}>
              <Ionicons name="add-circle" size={28} color={colors.primary} />
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen
        name="ajustes"
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings" size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
