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

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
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
