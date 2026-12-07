import { db } from './client';
import type {
  BackupData,
  BackupEvent,
  BackupFile,
  BackupMedication,
  BackupPet,
  BackupSetting,
  BackupWeight,
} from '@/lib/backup';
import { BACKUP_FORMAT, BACKUP_FORMAT_VERSION } from '@/lib/backup';
import { deletePetPhoto } from '@/lib/photos';
import { normalizeMedicationTimes } from '@/lib/medication';
import { latestVersion } from './migrations';
import { EVENT_KINDS, RECURRENCES, SPECIES } from '@/types';
import type { EventKind, Recurrence, Sex, Species } from '@/types';

/**
 * Exportación y restauración de la copia de seguridad.
 *
 * Solo se exportan los datos visibles: las filas con `deleted_at` no nulas se
 * omiten. Los eventos, pesos y pautas de una mascota eliminada tampoco se
 * incluyen, para que la copia siempre respete las claves foráneas.
 *
 * Las fotos no forman parte del JSON; al restaurar, `photo_uri` queda a NULL.
 * Así la copia es portable entre dispositivos y no contiene rutas locales.
 */

interface PetRow {
  id: string;
  name: string;
  species: string;
  breed: string | null;
  birthdate: string | null;
  sex: string | null;
  notes: string | null;
}

interface EventRow {
  id: string;
  pet_id: string;
  kind: string;
  title: string;
  starts_at: string;
  recurrence: string | null;
  notes: string | null;
  cost: number | null;
  done_at: string | null;
}

interface WeightRow {
  id: string;
  pet_id: string;
  measured_at: string;
  kg: number;
  note: string | null;
}

interface MedicationRow {
  id: string;
  pet_id: string;
  name: string;
  dose: string;
  starts_on: string;
  ends_on: string | null;
  times: string;
  notes: string | null;
  active: number;
}

interface SettingRow {
  key: string;
  value: string;
}

export function createBackup(appVersion: string): BackupFile {
  const petRows = db.getAllSync<PetRow>(
    `SELECT id, name, species, breed, birthdate, sex, notes
     FROM pets
     WHERE deleted_at IS NULL
     ORDER BY name COLLATE NOCASE ASC`,
  );

  const pets: BackupPet[] = petRows.map((row) => ({
    id: row.id,
    name: row.name,
    species: toSpecies(row.species),
    breed: row.breed,
    birthdate: row.birthdate,
    sex: toSex(row.sex),
    notes: row.notes,
  }));

  const petIds = new Set(pets.map((pet) => pet.id));

  const events: BackupEvent[] = db
    .getAllSync<EventRow>(
      `SELECT id, pet_id, kind, title, starts_at, recurrence, notes, cost, done_at
       FROM events
       WHERE deleted_at IS NULL
       ORDER BY starts_at ASC`,
    )
    .filter((row) => petIds.has(row.pet_id))
    .map((row) => ({
      id: row.id,
      petId: row.pet_id,
      kind: toEventKind(row.kind),
      title: row.title,
      startsAt: row.starts_at,
      recurrence: toRecurrence(row.recurrence),
      notes: row.notes,
      cost: Number.isSafeInteger(row.cost) ? row.cost : null,
      doneAt: row.done_at,
    }));

  const weights: BackupWeight[] = db
    .getAllSync<WeightRow>(
      `SELECT id, pet_id, measured_at, kg, note
       FROM weights
       WHERE kg > 0
       ORDER BY measured_at ASC, id ASC`,
    )
    .filter((row) => petIds.has(row.pet_id))
    .map((row) => ({
      id: row.id,
      petId: row.pet_id,
      measuredAt: row.measured_at,
      kg: row.kg,
      note: row.note,
    }));

  const medications: BackupMedication[] = db
    .getAllSync<MedicationRow>(
      `SELECT id, pet_id, name, dose, starts_on, ends_on, times, notes, active
       FROM medications
       WHERE deleted_at IS NULL
       ORDER BY starts_on ASC, id ASC`,
    )
    .filter((row) => petIds.has(row.pet_id))
    .map((row) => ({
      id: row.id,
      petId: row.pet_id,
      name: row.name,
      dose: row.dose,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      times: parseMedicationTimes(row.times),
      notes: row.notes,
      active: row.active === 1,
    }));

  const settings: BackupSetting[] = db.getAllSync<SettingRow>(
    'SELECT key, value FROM settings ORDER BY key ASC',
  );

  const data: BackupData = { pets, events, weights, medications, settings };

  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: latestVersion(),
    appVersion,
    exportedAt: new Date().toISOString(),
    data,
  };
}

/**
 * Reemplaza TODOS los datos por los de la copia, dentro de una transacción.
 * Si algo falla, SQLite revierte y los datos actuales quedan intactos.
 */
export function restoreBackup(backup: BackupFile): void {
  if (backup.format !== BACKUP_FORMAT || backup.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new Error('Formato de copia no compatible.');
  }

  const oldPhotos = db
    .getAllSync<{ photo_uri: string }>(
      'SELECT photo_uri FROM pets WHERE photo_uri IS NOT NULL',
    )
    .map((row) => row.photo_uri);

  const now = new Date().toISOString();

  db.withTransactionSync(() => {
    // Orden inverso a las claves foráneas.
    db.execSync('DELETE FROM events;');
    db.execSync('DELETE FROM weights;');
    db.execSync('DELETE FROM medications;');
    db.execSync('DELETE FROM settings;');
    db.execSync('DELETE FROM pets;');

    for (const pet of backup.data.pets) {
      db.runSync(
        `INSERT INTO pets
           (id, name, species, breed, birthdate, sex, photo_uri, notes,
            created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL)`,
        pet.id,
        pet.name,
        pet.species,
        pet.breed,
        pet.birthdate,
        pet.sex,
        pet.notes,
        now,
        now,
      );
    }

    for (const event of backup.data.events) {
      db.runSync(
        `INSERT INTO events
           (id, pet_id, kind, title, starts_at, ends_at, recurrence, notes,
            cost, done_at, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, NULL)`,
        event.id,
        event.petId,
        event.kind,
        event.title,
        event.startsAt,
        event.recurrence,
        event.notes,
        event.cost,
        event.doneAt,
        now,
        now,
      );
    }

    for (const weight of backup.data.weights) {
      db.runSync(
        `INSERT INTO weights (id, pet_id, measured_at, kg, note)
         VALUES (?, ?, ?, ?, ?)`,
        weight.id,
        weight.petId,
        weight.measuredAt,
        weight.kg,
        weight.note,
      );
    }

    for (const medication of backup.data.medications) {
      db.runSync(
        `INSERT INTO medications
           (id, pet_id, name, dose, starts_on, ends_on, times, notes, active,
            created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        medication.id,
        medication.petId,
        medication.name,
        medication.dose,
        medication.startsOn,
        medication.endsOn,
        JSON.stringify(medication.times),
        medication.notes,
        medication.active ? 1 : 0,
        now,
        now,
      );
    }

    for (const setting of backup.data.settings) {
      db.runSync(
        `INSERT INTO settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        setting.key,
        setting.value,
      );
    }
  });

  // Fuera de la transacción: si algo falló arriba, las fotos siguen ahí.
  for (const uri of oldPhotos) deletePetPhoto(uri);
}

function toSpecies(value: string): Species {
  return SPECIES.includes(value as Species) ? (value as Species) : 'otro';
}

function toSex(value: string | null): Sex | null {
  return value === 'M' || value === 'H' ? value : null;
}

function toEventKind(value: string): EventKind {
  return EVENT_KINDS.includes(value as EventKind) ? (value as EventKind) : 'note';
}

function toRecurrence(value: string | null): Recurrence | null {
  return value !== null && RECURRENCES.includes(value as Recurrence)
    ? (value as Recurrence)
    : null;
}

function parseMedicationTimes(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const strings = parsed.filter((time): time is string => typeof time === 'string');
    return normalizeMedicationTimes(strings) ?? [];
  } catch {
    return [];
  }
}
