import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Gestión de fotos de mascotas. El selector (expo-image-picker) devuelve el
 * archivo en la caché del sistema, que Android puede vaciar en cualquier
 * momento; por eso se copia a `documentDirectory/pet-photos/`, que persiste.
 *
 * En la BD se guarda solo el nombre del archivo (p. ej. "abc.jpg"). Las URIs
 * absolutas antiguas siguen siendo válidas por compatibilidad.
 */

function photosDir(): Directory {
  return new Directory(Paths.document, 'pet-photos');
}

function isAbsoluteUri(value: string): boolean {
  return value.includes('/');
}

/** Convierte el valor guardado en BD (nombre o URI absoluta heredada) a URI usable. */
export function resolvePhotoUri(stored?: string | null): string | null {
  if (!stored) return null;
  if (isAbsoluteUri(stored)) return stored;
  return new File(photosDir(), stored).uri;
}

/**
 * Normaliza un valor para guardarlo en BD: si es una URI absoluta dentro de
 * pet-photos/, extrae solo el nombre; si ya es un nombre, lo devuelve tal cual.
 */
export function normalizeStoredPhotoUri(value?: string | null): string | null {
  if (!value) return null;
  if (!isAbsoluteUri(value)) return value;
  const marker = 'pet-photos/';
  const idx = value.lastIndexOf(marker);
  if (idx >= 0) return value.slice(idx + marker.length);
  // URI absoluta ajena (no debería pasar): conservar por compatibilidad.
  return value;
}

/** Copia la foto elegida a la carpeta persistente y devuelve el nombre guardable. */
export async function savePetPhoto(tempUri: string): Promise<string> {
  const dir = photosDir();
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  const name = `${Crypto.randomUUID()}.jpg`;
  const dest = new File(dir, name);
  await new File(tempUri).copy(dest);
  return name;
}

/** Borra la foto persistente si existe. Acepta nombre o URI absoluta heredada. */
export function deletePetPhoto(stored?: string | null): void {
  if (!stored) return;
  try {
    const file = isAbsoluteUri(stored) ? new File(stored) : new File(photosDir(), stored);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('No se pudo borrar la foto de la mascota:', error);
  }
}
