import { db } from './client';

/**
 * Preferencias simples clave/valor. Siempre TEXTO: el llamador convierte a
 * booleano o número según convenga. Sin caché: leer es barato en SQLite.
 */

export function getSetting(key: string): string | null {
  const row = db.getFirstSync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  db.runSync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}

/** Lee un booleano guardado ('1'/'0'); devuelve el default si no existe. */
export function getBoolSetting(key: string, fallback: boolean): boolean {
  const value = getSetting(key);
  if (value == null) return fallback;
  return value === '1';
}

export function setBoolSetting(key: string, value: boolean): void {
  setSetting(key, value ? '1' : '0');
}
