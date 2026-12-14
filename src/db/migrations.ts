import { db, openPragmas } from './client';

/**
 * Migraciones incrementales. Cada clave es la versión a la que lleva el esquema.
 * `PRAGMA user_version` guarda la versión actual en el propio archivo de la BD,
 * así que no hay tablas ni estado extra que mantener.
 */
const MIGRATIONS: Record<number, string> = {
  1: `
    CREATE TABLE pets (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      species TEXT NOT NULL DEFAULT 'perro',
      breed TEXT,
      birthdate TEXT,
      sex TEXT,
      photo_uri TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE events (
      id TEXT PRIMARY KEY NOT NULL,
      pet_id TEXT NOT NULL REFERENCES pets(id),
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT,
      recurrence TEXT,
      notes TEXT,
      cost_cents INTEGER,
      done_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE weights (
      id TEXT PRIMARY KEY NOT NULL,
      pet_id TEXT NOT NULL REFERENCES pets(id),
      measured_at TEXT NOT NULL,
      kg REAL NOT NULL,
      note TEXT
    );

    CREATE TABLE settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `,

  // Los costos pasan de centavos (formato EUR) a pesos CLP enteros.
  // Los valores previos se dividieron por 100 al guardarlos, así que la
  // división aquí restaura el importe que el usuario tecleó.
  2: `
    ALTER TABLE events RENAME COLUMN cost_cents TO cost;
    UPDATE events SET cost = CAST(ROUND(cost / 100.0) AS INTEGER) WHERE cost IS NOT NULL;
  `,

  // Medicación ligera: nombre, dosis, periodo y 1–3 horas fijas del día.
  // `times` es un array JSON de 'HH:mm'; sin tabla de dosis ni tomas.
  3: `
    CREATE TABLE medications (
      id TEXT PRIMARY KEY NOT NULL,
      pet_id TEXT NOT NULL REFERENCES pets(id),
      name TEXT NOT NULL,
      dose TEXT NOT NULL,
      starts_on TEXT NOT NULL,
      ends_on TEXT,
      times TEXT NOT NULL,
      notes TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE INDEX idx_medications_pet_active ON medications(pet_id, active);
  `,

  // Fotos: guardar solo el nombre del archivo (no URI absoluta) y añadir índices
  // para las consultas de agenda/peso. La normalización es idempotente.
  4: `
    UPDATE pets
    SET photo_uri = substr(photo_uri, instr(photo_uri, 'pet-photos/') + length('pet-photos/'))
    WHERE photo_uri LIKE '%pet-photos/%';

    CREATE INDEX IF NOT EXISTS idx_events_pet ON events(pet_id, starts_at);
    CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events(starts_at);
    CREATE INDEX IF NOT EXISTS idx_events_starts_on ON events(substr(starts_at, 1, 10));
    CREATE INDEX IF NOT EXISTS idx_events_pending ON events(deleted_at, done_at, starts_at);
    CREATE INDEX IF NOT EXISTS idx_weights_pet ON weights(pet_id, measured_at);
  `,
};

export function latestVersion(): number {
  return Math.max(0, ...Object.keys(MIGRATIONS).map(Number));
}

export function currentVersion(): number {
  const row = db.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** Aplica las migraciones pendientes, cada una dentro de su propia transacción. */
export function migrateIfNeeded(): void {
  openPragmas();
  const from = currentVersion();
  const to = latestVersion();
  for (let v = from + 1; v <= to; v++) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATIONS[v]);
      db.execSync(`PRAGMA user_version = ${v};`);
    });
  }
}
