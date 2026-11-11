import * as SQLite from 'expo-sqlite';

/**
 * Conexión única a la base de datos local.
 * Los datos viven solo en el dispositivo (local-first, sin backend).
 */
export const db = SQLite.openDatabaseSync('mascotas.db');

export function openPragmas(): void {
  db.execSync('PRAGMA journal_mode = WAL;');
  db.execSync('PRAGMA foreign_keys = ON;');
}
