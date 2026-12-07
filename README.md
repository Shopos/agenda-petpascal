# Agenda PET

App móvil local-first para llevar la agenda de tus mascotas: eventos, pesos y
medicación pautada, con resumen diario y avisos locales. No hay backend ni
sincronización: los datos viven solo en el dispositivo.

Paquete Android: `com.shipuapp.pascalnote`.

## Funciones

- **Mascotas**: alta, edición y borrado (con foto opcional).
- **Eventos**: vacunas, revisiones, peluquería, etc., con recurrencia y costo.
- **Pesos**: historial y gráfica por mascota.
- **Medicación**: pautas con horas fijas y avisos locales.
- **Agenda**: vencidos, hoy, próximos 7 días y medicación del día.
- **Ajustes**: permisos de notificaciones, alarmas exactas, hora del resumen
  diario, aviso de prueba a 12 s y contadores de datos.
- **Copia de seguridad JSON**: exportar y restaurar todos los datos.

## Copia de seguridad

Desde **Ajustes → Copia de seguridad**:

- **Exportar**: genera un archivo `agenda-pet-AAAA-MM-DD.json` y abre el
  selector del sistema para guardarlo o compartirlo.
- **Restaurar**: elige un archivo JSON validado por la app. La restauración
  **reemplaza todos los datos actuales** (tras confirmación) e invalida los
  avisos para reprogramarlos desde la copia restaurada.

Detalles importantes:

- La copia incluye mascotas, eventos, pesos, medicación y ajustes.
- **No incluye fotos**: al restaurar, las mascotas quedan sin imagen.
- Se rechazan archivos con formato desconocido o con un esquema más nuevo que
  el de la app instalada.
- Tamaño máximo del archivo: 5 MB.
- Desinstalar la app borra la base de datos local. Guarda una copia fuera del
  móvil si quieres conservar los datos.

La copia está disponible en Android e iOS; en web la app muestra un aviso de
que no está disponible.

## Desarrollo

```bash
npm install
npx expo start        # servidor de desarrollo
npx expo lint         # lint
npx tsc --noEmit      # comprobación de tipos
npm test              # pruebas unitarias (vitest)
```

Rutas en `src/app/` (Expo Router). La lógica de datos está en `src/db/` y los
helpers puros en `src/lib/`.

## Build local de Android (sin EAS)

El APK se genera en este equipo; no hace falta cuenta de Expo ni EAS.

1. Instalar el SDK de Android (cmdline-tools, `platform-tools`, `platforms;android-37.0`,
   `build-tools;36.0.0`, `build-tools;37.0.0`, `ndk;27.1.12297006`, `cmake;3.22.1`) y definir
   `ANDROID_HOME`. El script crea el alias `platforms/android-37` si hace falta.
   También necesita un JDK completo con `javac` (usa `/usr/lib/jvm/java-17-openjdk-amd64`
   si el `JAVA_HOME` del sistema no lo incluye).
2. Ejecutar:

   ```bash
   ./scripts/build-apk.sh
   ```

   El script genera `android/` si no existe, crea un keystore en `~/.android-keys/`
   (guarda ese directorio y las contraseñas), compila solo `arm64-v8a` y deja el
   APK en `dist/agenda-pet-<version>.apk`.

3. Instalar el APK en el móvil (permitir «fuentes desconocidas») y conceder
   notificaciones, alarmas exactas y batería sin restricciones.

Para actualizar, ejecuta el script otra vez con la misma clave y aumenta
`expo.version`/`android.versionCode` en `app.json`. Desinstalar la app borra la
base de datos local.
