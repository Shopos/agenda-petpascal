import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { MAX_BACKUP_BYTES } from './backup';

/**
 * Entrada/salida de la copia de seguridad. Aislado de la UI para que Ajustes
 * solo se encargue de mostrar el resultado.
 *
 * El JSON se escribe en la caché y se comparte con el selector del sistema;
 * así el usuario decide si lo guarda en Archivos, Drive, correo, etc.
 */

export type ExportResult = { shared: boolean; uri: string };

export async function exportBackupFile(
  json: string,
  fileName: string,
): Promise<ExportResult> {
  if (Platform.OS === 'web') {
    throw new Error('La copia de seguridad está disponible en la app Android o iOS.');
  }

  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(json);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Guardar copia de seguridad',
    });
  }

  return { shared: canShare, uri: file.uri };
}

export type PickedBackup =
  | { canceled: true }
  | { canceled: false; name: string; text: string };

export async function pickBackupText(): Promise<PickedBackup> {
  if (Platform.OS === 'web') {
    throw new Error('La restauración está disponible en la app Android o iOS.');
  }

  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) return { canceled: true };
  const asset = result.assets[0];
  if (!asset) return { canceled: true };

  if (asset.size != null && asset.size > MAX_BACKUP_BYTES) {
    throw new Error('El archivo supera el límite de 5 MB.');
  }

  const text = await new File(asset.uri).text();
  if (text.length > MAX_BACKUP_BYTES) {
    throw new Error('El archivo supera el límite de 5 MB.');
  }

  return { canceled: false, name: asset.name, text };
}
