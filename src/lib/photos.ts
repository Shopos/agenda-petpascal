import { Directory, File, Paths } from 'expo-file-system';

/**
 * Gestión de fotos de mascotas. El selector (expo-image-picker) devuelve el
 * archivo en la caché del sistema, que Android puede vaciar en cualquier
 * momento; por eso se copia a `documentDirectory/pet-photos/`, que persiste.
 */

function photosDir(): Directory {
  return new Directory(Paths.document, 'pet-photos');
}

/** Copia la foto elegida a la carpeta persistente y devuelve su URI final. */
export async function savePetPhoto(tempUri: string, petId: string): Promise<string> {
  const dir = photosDir();
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  const dest = new File(dir, `${petId}.jpg`);
  if (dest.exists) {
    dest.delete();
  }
  await new File(tempUri).copy(dest);
  return dest.uri;
}

/** Borra la foto persistente si existe. Ignora errores: no es crítico. */
export function deletePetPhoto(uri?: string | null): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('No se pudo borrar la foto de la mascota:', error);
  }
}
