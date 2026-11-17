import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Text, View, useColorScheme } from 'react-native';

import { migrateIfNeeded } from '@/db/migrations';
import {
  ensureNotificationChannels,
  refreshDailySummaries,
  rebuildMedicationNotifications,
} from '@/lib/notify';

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

/**
 * Los avisos se muestran también con la app abierta (banner + lista).
 * El sonido y la vibración los gobierna el canal Android, no el handler.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Al abrir la app: crear canales (antes del permiso en Android 13+) y
 * reconciliar las alarmas de medicación con la BD, que es la fuente de verdad.
 */
async function refreshNotifications(): Promise<void> {
  try {
    await ensureNotificationChannels();
    await rebuildMedicationNotifications();
  } catch (error) {
    console.warn('No se pudieron reconciliar los avisos:', error);
  }
  await refreshDailySummaries();
}

/** Deep link al tocar una notificación: data.url → pantalla de la mascota. */
function useNotificationObserver() {
  useEffect(() => {
    function redirect(notification: Notifications.Notification) {
      const url = notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/')) {
        router.push(url as never);
        Notifications.clearLastNotificationResponse();
      }
    }

    const response = Notifications.getLastNotificationResponse();
    if (response?.notification) {
      redirect(response.notification);
    }

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      redirect(response.notification);
    });

    return () => {
      subscription.remove();
    };
  }, []);
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    void refreshNotifications();
  }, []);

  useNotificationObserver();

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
        <Stack.Screen name="peso/nueva" options={{ title: 'Registrar peso' }} />
        <Stack.Screen name="peso/[id]/editar" options={{ title: 'Editar peso' }} />
        <Stack.Screen name="medicamento/nueva" options={{ title: 'Nueva medicación' }} />
        <Stack.Screen name="medicamento/[id]/editar" options={{ title: 'Editar medicación' }} />
      </Stack>
    </ThemeProvider>
  );
}
