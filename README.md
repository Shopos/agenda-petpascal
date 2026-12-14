<div align="center">

<img src="assets/images/icon.png" alt="Agenda PET" width="112" />

# 🐾 Agenda PET

**La agenda de salud de tus mascotas, sin cuentas, sin nube y sin distracciones.**

[![Platform](https://img.shields.io/badge/platform-Android-3DDC84?logo=android&logoColor=white)](#)
[![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tests](https://img.shields.io/badge/tests-54%20passing-2E6B45?logo=vitest&logoColor=white)](#pruebas)

</div>

---

## ¿Qué es?

Agenda PET es una app móvil **local-first** para llevar el cuidado de tus mascotas:
vacunas, controles veterinarios, peso y, sobre todo, **medicación con avisos
locales**. Todo vive en el dispositivo: no hay backend, no hay registro y no se
envía ningún dato a un servidor.

Nació como proyecto personal para resolver un problema concreto: no olvidar una
toma de medicación ni perder el hilo de cuándo toca la próxima vacuna.

> **Android · APK local · datos solo en tu teléfono.**

## Capturas

<!-- TODO: agregar capturas en docs/screenshots/ (01-hoy.png, 02-mascotas.png, 03-detalle.png, 04-medicacion.png, 05-ajustes.png) -->
Vista principal, dentro de esta vista se ven las principales actividades a tener en cuenta por una mascota, desde visitas agendadas, medicaciones, y otros eventos 

 ![Hoy](docs/screenshots/Screenshot_2026-12-14-16-29-23-924_com.shipuapp.pascalnote.png) 

Cada mascota que agregas a la agenda tiene su propio ambiente donde se puede controlar su peso histórico como también gestionar sus eventos

![mascota](docs/screenshots/Screenshot_2026-12-14-16-09-30-314_com.shipuapp.pascalnote.png)

Los eventos a agregar varían a la hora de describirlos, mientras las vacunas y desparasitaciones pueden ser periódicas, las visitas a veterinario y notas pueden ser definidas para un simple aviso
![eventos](docs/screenshots/Screenshot_2026-12-14-16-09-19-808_com.shipuapp.pascalnote.png)
En este caso la vacuna al ser anual, una vez marcada como hecha, la siguiente se asigna para el mismo día pero en el periodo esperado, en este caso 1 año
![eventosP](docs/screenshots/Screenshot_2026-12-14-16-24-40-603_com.shipuapp.pascalnote.png)

Al estar pensado como una app local y de almacenamiento directo, la forma de preservar la información y respaldar viene definida con el uso de JSON. Sin embargo las imágenes de la mascota como las usadas en su perfil no pueden ser guardadas. Para acceder a estas, se debe ingresar a la ventana de configuraciones.
![json](docs/screenshots/Screenshot_2026-12-14-16-09-40-374_com.shipuapp.pascalnote.png)

## Funciones

| | |
|---|---|
| 🐶 **Mascotas** | Alta, edición y borrado con foto. Al borrar, se eliminan también sus eventos, medicación, pesos y foto. |
| 📅 **Agenda** | Vencidos, hoy y próximos 7 días. Eventos con recurrencia automática. |
| 💊 **Medicación pautada** | Pautas con 1–3 horas fijas al día, pausa sin borrar y avisos locales. |
| ⚖️ **Peso** | Historial y gráfica por mascota. |
| 🔔 **Resumen diario** | Notificación con lo pendiente del día a la hora que elijas. |
| 🧪 **Aviso de prueba** | Comprueba en 12 segundos que las notificaciones funcionan. |
| 💾 **Copia de seguridad** | Exporta y restaura todos los datos en un JSON validado. |

### Pensada para el día a día

- **Offline de verdad**: SQLite en el dispositivo, sin latencia de red.
- **Avisos sin servidor**: se programan con `expo-notifications` en el propio teléfono.
- **Tema claro y oscuro** automático.
- **Importación segura**: valida el archivo y restaura dentro de una transacción.

## Stack

- **Expo SDK 58** + **React Native 0.88** + **Expo Router**
- **TypeScript** estricto
- **expo-sqlite** con migraciones versionadas (`PRAGMA user_version`)
- **expo-notifications** para medicación, resumen diario y aviso de prueba
- **date-fns** para fechas en español
- **Vitest** para la lógica pura (54 tests)

## Arquitectura

```text
src/
├── app/            # Rutas de Expo Router (pantallas y layouts)
│   ├── (tabs)/     # Hoy, Mascotas, Ajustes
│   ├── mascota/    # Alta, detalle y edición
│   ├── evento/     # Alta y edición de eventos
│   └── medicamento/# Alta y edición de pautas
├── components/     # UI reutilizable
├── db/             # Repositorios SQLite y migraciones
├── hooks/          # Estado y consultas de pantalla
├── lib/            # Lógica pura: fechas, medicación, backup, avisos
└── types.ts        # Tipos del dominio
```

La regla del proyecto: **la base de datos es la fuente de verdad**. Las alarmas no
se guardan una a una; al abrir la app o cambiar datos se cancelan y se reconstruyen
desde las pautas activas.

## Cómo ejecutarlo

Requisitos: Node.js 22+, npm y, para compilar el APK, Android SDK + JDK 17.

```bash
npm install
npx expo start        # servidor de desarrollo
npx expo lint         # lint
npx tsc --noEmit      # tipos
npm test              # pruebas unitarias
```

> Para probar notificaciones nativas conviene un **development build**; Expo Go no
> incluye todos los módulos nativos.

## Build local del APK (sin EAS)

El APK se compila en tu equipo, sin cuenta de Expo ni Play Store.

```bash
./scripts/build-apk.sh
```

El script:

1. genera `android/` si no existe;
2. crea o reutiliza el keystore en `~/.android-keys/`;
3. compila **solo `arm64-v8a`**;
4. deja el APK en `dist/agenda-pet-<version>.apk`.

Para actualizar, vuelve a ejecutarlo con la **misma clave** y sube
`expo.version` / `android.versionCode` en `app.json`. Cambiar de keystore impide
actualizar una app ya instalada.

## Copia de seguridad

En **Ajustes → Copia de seguridad**:

- **Exportar** genera `agenda-pet-AAAA-MM-DD.json` y abre el selector del sistema.
- **Restaurar** valida el archivo y **reemplaza todos los datos** tras confirmar.

La copia incluye mascotas, eventos, pesos, medicación y ajustes. **No incluye
fotos.** Se rechazan archivos con formato desconocido o de un esquema más nuevo.

## Privacidad

- Sin cuentas, sin analytics y sin red.
- Los datos y las fotos quedan en el almacenamiento privado de la app.
- Desinstalar la app borra su base de datos: guarda una copia si quieres conservarla.

## Limitaciones y próximos pasos

- Objetivo actual: Android (iOS compatible a nivel de código; web no soportada).
- Notificaciones en algunos fabricantes con ahorro de energía agresivo.
- Copia de seguridad sin fotos (solo datos).
- Sin sincronización entre dispositivos.
- Cobertura de tests centrada en la lógica pura; faltan pruebas de integración de SQLite.

## Autor

Hecho por **Jorge Jiménez**.

Proyecto personal de aprendizaje y portafolio. Si te sirve o tienes ideas,
abre un issue. ⭐
