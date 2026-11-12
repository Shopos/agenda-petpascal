import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text, View, useColorScheme } from 'react-native';

import { migrateIfNeeded } from '@/db/migrations';

SplashScreen.preventAutoHideAsync();

/**
 * La BD se inicializa de forma síncrona (APIs sync de expo-sqlite) antes del
 * primer render: así ninguna pantalla lee de una base sin migrar. Solo si la
 * migración falla se muestra un mensaje de error bloqueante.
 */
let dbReady = true;
try {
  migrateIfNeeded();
} catch (error) {
  dbReady = false;
  console.error('No se pudo inicializar la base de datos:', error);
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  if (!dbReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ textAlign: 'center' }}>
          No se pudo abrir la base de datos. Prueba a reinstalar la aplicación.
        </Text>
      </View>
    );
  }

  // El navegador de Stack pinta el fondo detrás de las pantallas durante las
  // transiciones: con el tema por defecto (blanco) se ve un destello al
  // navegar. Se alinea con la paleta de la app.
  const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colorScheme === 'dark' ? '#141513' : '#FAF9F5',
      card: colorScheme === 'dark' ? '#141513' : '#FAF9F5',
      text: colorScheme === 'dark' ? '#F4F3EE' : '#1D1C18',
      border: colorScheme === 'dark' ? '#212321' : '#F0EEE6',
      primary: colorScheme === 'dark' ? '#6FCB8E' : '#2E6B45',
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <Stack
        screenOptions={{ contentStyle: { backgroundColor: navTheme.colors.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="mascota/nueva" options={{ title: 'Nueva mascota' }} />
        <Stack.Screen name="mascota/[id]" options={{ title: 'Detalle' }} />
        <Stack.Screen name="mascota/[id]/editar" options={{ title: 'Editar mascota' }} />
        <Stack.Screen name="evento/nueva" options={{ title: 'Nuevo evento' }} />
        <Stack.Screen name="evento/[id]/editar" options={{ title: 'Editar evento' }} />
      </Stack>
    </ThemeProvider>
  );
}
