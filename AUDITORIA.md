# Auditoría de código · Agenda PET

Fecha: 2026-12-07 · Stack: Expo SDK 58, React Native 0.88, TypeScript, expo-sqlite, expo-notifications.

## Resumen

El código está bien organizado: capas claras (`db/`, `lib/`, `hooks/`, `components/`), migraciones con `PRAGMA user_version`, borrado lógico y funciones puras con tests.

Verificaciones ejecutadas:

- `vitest`: 31 de 31 tests pasan.
- `expo lint`: sin errores reportados.
- `tsc --noEmit`: un único error (`@/global.css`), causado por no haber generado los tipos de Expo (`expo-env.d.ts`), no por el código.
- `npm audit --omit=dev`: 7 hallazgos, todos en herramientas de desarrollo (cross-spawn, ws de Metro, minimatch, terser, node-forge). No entran en el APK.

## Prioridad alta

### 1. Borrar una mascota deja datos huérfanos
- `softDeletePet` (`src/db/pets.ts`) no toca sus eventos, medicaciones ni pesos.
- `listOverdueEvents` no hace join con mascotas: los eventos vencidos de una mascota borrada siguen apareciendo en «Hoy», sin nombre.
- `listActiveMedications` no filtra mascotas borradas: sus alarmas se siguen programando y sonando.
- `src/app/mascota/[id]/editar.tsx` no llama a `syncAllNotifications()` tras borrar.
- Además la foto se elimina aunque el registro sea solo un borrado lógico (incoherente).

**Corrección sugerida:** al borrar, marcar también como borrados sus eventos y medicaciones (en una transacción), filtrar por mascota activa en las consultas agregadas y resincronizar notificaciones.

### 2. No hay copia de seguridad
Los datos viven solo en el dispositivo. Desinstalar la app o perder el teléfono borra todo. Ajustes menciona una «Fase 3» de export/import JSON que no existe.

**Corrección sugerida:** export/import JSON (con versión de esquema) usando `expo-file-system` y el selector de documentos.

### 3. `markEventDone` no es atómico
`src/db/events.ts` marca el evento como hecho y después crea la siguiente ocurrencia, sin transacción. Si falla entre ambos pasos se pierde la recurrencia.

**Corrección sugerida:** envolver ambos pasos en `db.withTransactionSync`.

### 4. Posible límite de alarmas de Android
`rebuildMedicationNotifications` programa 30 días × hasta 3 tomas por pauta (hasta 90 alarmas por pauta). Android limita las alarmas por app (alrededor de 500), por lo que con 5–6 pautas de 3 tomas se llega al tope.

**Corrección sugerida:** reducir la ventana según la cantidad de tomas, o fijar un tope total y priorizar las más próximas.

## Prioridad media

- **Foto desactualizada al editar.** `editar.tsx` guarda siempre `${pet.id}.jpg`, la misma ruta; `expo-image` cachea por URI y probablemente seguirá mostrando la anterior. En `nueva.tsx` sí se usa un UUID distinto. *Solución:* nombre único por guardado y borrar el archivo anterior.
- **URIs de foto absolutas.** Se guarda la ruta completa en la BD; en iOS el directorio de la app cambia entre actualizaciones. *Solución:* guardar solo el nombre de archivo y componer la ruta al leer.
- **La capa `db` no valida.** `createMedication` guardaría el texto `"null"` si `normalizeMedicationTimes` devuelve `null`. No hay `CHECK` en las tablas (`kg > 0`, `kind`, `species`). Solo valida la UI.
- **Conteos de Ajustes incorrectos.** `tableCount` cuenta registros con `deleted_at`. Ya existe `countEvents()` que sí filtra.
- **Faltan índices** en `events(pet_id)`, `events(starts_at)`, `weights(pet_id)`. Además `substr(starts_at,1,10)` impide usar índice sobre esa columna; considerar una columna `starts_on` indexable. Con pocos datos no se nota.
- **Tabla `weights` inconsistente** con el resto: sin `created_at`/`updated_at`/`deleted_at` y con borrado físico.
- **Cobertura de tests limitada.** `vitest` solo incluye `src/lib`. Sin pruebas para `markEventDone`, migraciones ni repositorios `db`.
- **Costo mal interpretado.** El formulario acepta `1.5` y lo guarda como `15` (se eliminan puntos y comas).

## Prioridad baja y limpieza

- **Dependencias sin uso en `src`:** `expo-glass-effect`, `expo-symbols`, `expo-web-browser`, `expo-device`, `@expo/ui`, `expo-font`, `expo-system-ui`, `expo-status-bar`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-worklets`. Verificar si Expo Router las requiere antes de quitarlas.
- **Restos de la plantilla:** README genérico, imágenes `react-logo*`, `expo-badge*`, `tutorial-web.png`, `scripts/reset-project.js`, fondo del icono adaptable `#E6F4FE`.
- **Nombres inconsistentes:** app «Agenda PET», paquete `com.shipuapp.pascalnote`, slug `mascotasApp`. El paquete Android es difícil de cambiar tras publicar.
- **`web.output: "server"`** no tiene sentido con la API síncrona de SQLite. Quitarlo si no se usa la versión web.
- **Colores duplicados** a mano en `src/app/_layout.tsx` (tema de navegación) respecto de `constants/theme.ts`.
- **Validación muerta** en `event-form.tsx`: `!title.trim() && !meta.defaultTitle` nunca es verdadero.
- **Docstring mal ubicado** en `src/lib/dates.ts` (el de `relativeDayLabel` quedó sobre `isValidEventDateTime`).
- **Accesibilidad:** botones de cabecera (`headerRight`) y varios `Pressable` sin `accessibilityLabel`.
- **Permiso `SCHEDULE_EXACT_ALARM`:** si se publica en Google Play, requiere justificación de la política de alarmas exactas.

## Build y operación

- El keystore se genera en `~/.android-keys/` con contraseñas en un `.env`. **Respáldalo**: sin él no se podrán publicar actualizaciones del mismo APK.
- Las contraseñas del keystore se pasan por línea de comandos a Gradle (visibles en la lista de procesos). Aceptable en máquina personal.
- El APK se compila solo para `arm64-v8a` y sin minificar.

## Orden sugerido

1. Puntos 1 a 3 de prioridad alta.
2. Export/import JSON.
3. Punto 4 (límite de alarmas) y fotos.
4. Validaciones, índices, tests de `db`.
5. Limpieza de dependencias y plantilla.
