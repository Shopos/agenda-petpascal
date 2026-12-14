# Auditoría de código · Agenda PET

Fecha auditoría: 2026-12-07 · Actualización: 2026-12-14  
Stack: Expo SDK 58, React Native 0.88, TypeScript, expo-sqlite, expo-notifications.

## Resumen

Código organizado por capas (`db/`, `lib/`, `hooks/`, `components/`), migraciones con `PRAGMA user_version`, y lógica pura testeada.

Estado verificado el 2026-12-14:

- `npx tsc --noEmit`: OK.
- `npx expo lint`: OK.
- `npm test`: 54 tests pasando (7 archivos).
- `npx expo-doctor`: 20/20 checks OK.
- `npm audit --omit=dev`: 7 hallazgos en dependencias transitivas de herramientas de Expo/Metro (no entran en el APK). No usar `npm audit fix --force` (propone bajar Expo a 52).

## Corregido

- **Copia de seguridad (Fase 3).** Exportación/importación JSON validada, restauración transaccional, UI en Ajustes. La copia no incluye fotos.
- **Borrado de mascota en cascada.** `softDeletePet` marca la mascota como borrada, limpia `photo_uri`, soft-delete de eventos y medicaciones, y borrado físico de `weights` en una sola transacción. La pantalla elimina el archivo de foto y resincroniza avisos.
- **Eventos de mascotas borradas.** Las consultas de agenda y medicación activa hacen `JOIN pets ... deleted_at IS NULL`.
- **`markEventDone` atómico.** Completar un evento recurrente y crear la siguiente ocurrencia ocurre en una transacción.
- **Fotos robustas.** Nombre único por foto (`UUID.jpg`), ruta relativa en BD, resolución compatible con URIs absolutas antiguas. Migración v4 normaliza rutas existentes.
- **Validación en repositorios.** Se validan campos de mascotas, eventos, medicación y pesos antes de escribir en BD. Medicación inválida ya no se guarda como `"null"`.
- **Costo CLP.** Parser puro: acepta `1500`, `1.500`, `1,500`; rechaza decimales ambiguos (`1.5`, `1,5`).
- **Presupuesto de alarmas.** Ventana de 30 días con tope de 400 alarmas de medicación; se priorizan las más próximas y se recalculan al abrir/guardar.
- **Índices.** Migración v4 añade índices para agenda y pesos.
- **Accesibilidad básica.** Botones de cabecera y acciones de foto con `accessibilityRole`/`accessibilityLabel`.
- **Docstring/tema/validación muerta.** Corregido `relativeDayLabel` en `dates.ts`, colores de navegación desde `Colors`, y eliminada condición muerta en `event-form`.
- **Web no soportado.** Se retiró `web.output: "server"` y el script `web`. El objetivo es Android/iOS.
- **Limpieza de plantilla.** Eliminados assets/scripts de plantilla no usados (`react-logo*`, `expo-badge*`, `tutorial-web.png`, `tabIcons/`, `reset-project.js`).
- **Dependencias.** `expo-device` y `expo-web-browser` eliminadas (sin uso). No se eliminaron dependencias que Expo Router declara como peers (`@expo/ui`, `expo-glass-effect`, `expo-status-bar`, `expo-system-ui`, `expo-symbols`, `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets`) ni `expo-font`/`react-native-svg` usados por la app.

## Pendiente / decisiones

- **Pruebas de integración SQLite.** Los tests cubren lógica pura (`src/lib` y validaciones); falta integración real contra SQLite (pospuesta).
- **`weights` sin `deleted_at`.** Se mantiene como dato casual; al borrar mascota se eliminan físicamente.
- **Notificaciones en segundo plano.** Depende del ahorro de energía del fabricante; fuera del alcance de esta auditoría.
- **Backup sin fotos.** Decisión de producto vigente.
- **Nombres/identidad.** Nombre visible “Agenda PET”, slug `mascotasApp`, paquete `com.shipuapp.pascalnote` (no renombrar paquete: rompe actualizaciones).
- **Google Play / `SCHEDULE_EXACT_ALARM`.** No aplica mientras la distribución sea APK local.
- **Keystore.** Guardar `~/.android-keys/agenda-pet-release.jks` y `agenda-pet.env` fuera del equipo.

## Verificación manual recomendada

- Actualizar sobre una instalación con datos (migración v3→v4).
- Crear/editar/quitar foto de mascota; cerrar y reabrir.
- Borrar mascota con eventos, medicación y pesos; confirmar que desaparece de agenda y avisos.
- Completar evento recurrente (una sola siguiente ocurrencia).
- Probar costo `1500`, `1.500` y rechazo de `1.5`.
- Exportar/restaurar JSON.
- Comprobar tope de avisos con muchas pautas.
