import { EVENT_KINDS, RECURRENCES, SPECIES } from '@/types';
import type { EventKind, Recurrence, Sex, Species } from '@/types';

/**
 * Formato de copia de seguridad en JSON. Es independiente del esquema SQLite:
 * el archivo guarda el dominio visible (sin filas borradas ni fotos) y un
 * `schemaVersion` para poder rechazar copias de versiones más nuevas.
 *
 * La validación es deliberadamente estricta con la estructura, los tipos y las
 * referencias entre tablas, pero tolerante con las fechas: la app ya sabe
 * mostrar y editar fechas antiguas inválidas sin romperse.
 */

export const BACKUP_FORMAT = 'agenda-pet-backup';
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export type BackupPet = {
  id: string;
  name: string;
  species: Species;
  breed: string | null;
  birthdate: string | null;
  sex: Sex | null;
  notes: string | null;
};

export type BackupEvent = {
  id: string;
  petId: string;
  kind: EventKind;
  title: string;
  startsAt: string;
  recurrence: Recurrence | null;
  notes: string | null;
  cost: number | null;
  doneAt: string | null;
};

export type BackupWeight = {
  id: string;
  petId: string;
  measuredAt: string;
  kg: number;
  note: string | null;
};

export type BackupMedication = {
  id: string;
  petId: string;
  name: string;
  dose: string;
  startsOn: string;
  endsOn: string | null;
  times: string[];
  notes: string | null;
  active: boolean;
};

export type BackupSetting = {
  key: string;
  value: string;
};

export type BackupData = {
  pets: BackupPet[];
  events: BackupEvent[];
  weights: BackupWeight[];
  medications: BackupMedication[];
  settings: BackupSetting[];
};

export type BackupFile = {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  data: BackupData;
};

export type BackupValidation =
  | { ok: true; backup: BackupFile }
  | { ok: false; error: string };

/** `agenda-pet-2026-12-07.json` (fecha UTC, estable entre dispositivos). */
export function backupFileName(date: Date = new Date()): string {
  return `agenda-pet-${date.toISOString().slice(0, 10)}.json`;
}

export function parseBackupJson(text: string, latestSchemaVersion: number): BackupValidation {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return fail('El archivo no contiene JSON válido.');
  }
  return validateBackup(value, latestSchemaVersion);
}

export function validateBackup(
  value: unknown,
  latestSchemaVersion: number,
): BackupValidation {
  if (!isRecord(value)) return fail('El contenido no es un objeto JSON.');

  if (value.format !== BACKUP_FORMAT) {
    return fail('No parece una copia de seguridad de Agenda PET.');
  }
  if (value.formatVersion !== BACKUP_FORMAT_VERSION) {
    return fail('El formato de la copia no es compatible con esta versión de la app.');
  }
  if (!isInteger(value.schemaVersion) || value.schemaVersion < 1) {
    return fail('La copia no indica una versión de esquema válida.');
  }
  if (value.schemaVersion > latestSchemaVersion) {
    return fail(
      `La copia usa un esquema más nuevo (${value.schemaVersion}) que esta app (${latestSchemaVersion}). Actualiza Agenda PET antes de restaurarla.`,
    );
  }
  if (!isNonEmptyString(value.exportedAt) || Number.isNaN(Date.parse(value.exportedAt))) {
    return fail('La copia no tiene una fecha de exportación válida.');
  }
  if (!isNonEmptyString(value.appVersion)) {
    return fail('La copia no indica la versión de la app que la creó.');
  }
  if (!isRecord(value.data)) return fail('La copia no contiene datos.');

  const data = value.data;

  const pets = readPets(data.pets);
  if ('error' in pets) return fail(pets.error);
  const petIds = new Set(pets.value.map((pet) => pet.id));

  const events = readEvents(data.events, petIds);
  if ('error' in events) return fail(events.error);

  const weights = readWeights(data.weights, petIds);
  if ('error' in weights) return fail(weights.error);

  const medications = readMedications(data.medications, petIds);
  if ('error' in medications) return fail(medications.error);

  const settings = readSettings(data.settings);
  if ('error' in settings) return fail(settings.error);

  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT,
      formatVersion: BACKUP_FORMAT_VERSION,
      schemaVersion: value.schemaVersion,
      appVersion: value.appVersion,
      exportedAt: value.exportedAt,
      data: {
        pets: pets.value,
        events: events.value,
        weights: weights.value,
        medications: medications.value,
        settings: settings.value,
      },
    },
  };
}

/* ---------- Lectura tipada de cada colección ---------- */

type ReadResult<T> = { value: T } | { error: string };

const MAX_ID = 200;
const MAX_TEXT = 5000;

function readPets(input: unknown): ReadResult<BackupPet[]> {
  if (!Array.isArray(input)) return { error: 'Falta la lista de mascotas.' };

  const result: BackupPet[] = [];
  const ids = new Set<string>();

  for (let i = 0; i < input.length; i++) {
    const row = input[i];
    const path = `mascotas[${i}]`;
    if (!isRecord(row)) return { error: `${path} no es un objeto.` };

    const id = readId(row.id, `${path}.id`);
    if ('error' in id) return id;
    if (ids.has(id.value)) return { error: `Hay una mascota repetida (${id.value}).` };
    ids.add(id.value);

    const name = readText(row.name, `${path}.name`, false);
    if ('error' in name) return name;
    if (!SPECIES.includes(row.species as Species)) {
      return { error: `${path}.species no es una especie válida.` };
    }
    const breed = readNullableText(row.breed, `${path}.breed`);
    if ('error' in breed) return breed;
    const birthdate = readNullableText(row.birthdate, `${path}.birthdate`);
    if ('error' in birthdate) return birthdate;
    if (row.sex !== null && row.sex !== 'M' && row.sex !== 'H') {
      return { error: `${path}.sex debe ser "M", "H" o null.` };
    }
    const notes = readNullableText(row.notes, `${path}.notes`);
    if ('error' in notes) return notes;

    result.push({
      id: id.value,
      name: name.value,
      species: row.species as Species,
      breed: breed.value,
      birthdate: birthdate.value,
      sex: row.sex as Sex | null,
      notes: notes.value,
    });
  }

  return { value: result };
}

function readEvents(input: unknown, petIds: Set<string>): ReadResult<BackupEvent[]> {
  if (!Array.isArray(input)) return { error: 'Falta la lista de eventos.' };

  const result: BackupEvent[] = [];
  const ids = new Set<string>();

  for (let i = 0; i < input.length; i++) {
    const row = input[i];
    const path = `eventos[${i}]`;
    if (!isRecord(row)) return { error: `${path} no es un objeto.` };

    const id = readId(row.id, `${path}.id`);
    if ('error' in id) return id;
    if (ids.has(id.value)) return { error: `Hay un evento repetido (${id.value}).` };
    ids.add(id.value);

    const petId = readReference(row.petId, `${path}.petId`, petIds);
    if ('error' in petId) return petId;
    if (!EVENT_KINDS.includes(row.kind as EventKind)) {
      return { error: `${path}.kind no es un tipo de evento válido.` };
    }
    const title = readText(row.title, `${path}.title`, false);
    if ('error' in title) return title;
    const startsAt = readText(row.startsAt, `${path}.startsAt`, false);
    if ('error' in startsAt) return startsAt;
    if (row.recurrence !== null && !RECURRENCES.includes(row.recurrence as Recurrence)) {
      return { error: `${path}.recurrence no es una recurrencia válida.` };
    }
    const notes = readNullableText(row.notes, `${path}.notes`);
    if ('error' in notes) return notes;
    if (row.cost !== null && (!isInteger(row.cost) || row.cost < 0)) {
      return { error: `${path}.cost debe ser un entero positivo o null.` };
    }
    const doneAt = readNullableText(row.doneAt, `${path}.doneAt`);
    if ('error' in doneAt) return doneAt;

    result.push({
      id: id.value,
      petId: petId.value,
      kind: row.kind as EventKind,
      title: title.value,
      startsAt: startsAt.value,
      recurrence: row.recurrence as Recurrence | null,
      notes: notes.value,
      cost: row.cost as number | null,
      doneAt: doneAt.value,
    });
  }

  return { value: result };
}

function readWeights(input: unknown, petIds: Set<string>): ReadResult<BackupWeight[]> {
  if (!Array.isArray(input)) return { error: 'Falta la lista de pesos.' };

  const result: BackupWeight[] = [];
  const ids = new Set<string>();

  for (let i = 0; i < input.length; i++) {
    const row = input[i];
    const path = `pesos[${i}]`;
    if (!isRecord(row)) return { error: `${path} no es un objeto.` };

    const id = readId(row.id, `${path}.id`);
    if ('error' in id) return id;
    if (ids.has(id.value)) return { error: `Hay un peso repetido (${id.value}).` };
    ids.add(id.value);

    const petId = readReference(row.petId, `${path}.petId`, petIds);
    if ('error' in petId) return petId;
    const measuredAt = readText(row.measuredAt, `${path}.measuredAt`, false);
    if ('error' in measuredAt) return measuredAt;
    if (typeof row.kg !== 'number' || !Number.isFinite(row.kg) || row.kg <= 0) {
      return { error: `${path}.kg debe ser un número mayor que cero.` };
    }
    const note = readNullableText(row.note, `${path}.note`);
    if ('error' in note) return note;

    result.push({
      id: id.value,
      petId: petId.value,
      measuredAt: measuredAt.value,
      kg: row.kg,
      note: note.value,
    });
  }

  return { value: result };
}

function readMedications(
  input: unknown,
  petIds: Set<string>,
): ReadResult<BackupMedication[]> {
  if (!Array.isArray(input)) return { error: 'Falta la lista de medicación.' };

  const result: BackupMedication[] = [];
  const ids = new Set<string>();

  for (let i = 0; i < input.length; i++) {
    const row = input[i];
    const path = `medicación[${i}]`;
    if (!isRecord(row)) return { error: `${path} no es un objeto.` };

    const id = readId(row.id, `${path}.id`);
    if ('error' in id) return id;
    if (ids.has(id.value)) return { error: `Hay una pauta repetida (${id.value}).` };
    ids.add(id.value);

    const petId = readReference(row.petId, `${path}.petId`, petIds);
    if ('error' in petId) return petId;
    const name = readText(row.name, `${path}.name`, false);
    if ('error' in name) return name;
    const dose = readText(row.dose, `${path}.dose`, false);
    if ('error' in dose) return dose;
    const startsOn = readText(row.startsOn, `${path}.startsOn`, false);
    if ('error' in startsOn) return startsOn;
    const endsOn = readNullableText(row.endsOn, `${path}.endsOn`);
    if ('error' in endsOn) return endsOn;
    const notes = readNullableText(row.notes, `${path}.notes`);
    if ('error' in notes) return notes;
    if (typeof row.active !== 'boolean') {
      return { error: `${path}.active debe ser true o false.` };
    }
    if (!Array.isArray(row.times) || row.times.length > 3) {
      return { error: `${path}.times debe tener entre 0 y 3 horas.` };
    }
    const times: string[] = [];
    for (let j = 0; j < row.times.length; j++) {
      const time = row.times[j];
      if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        return { error: `${path}.times[${j}] no es una hora HH:MM válida.` };
      }
      times.push(time);
    }

    result.push({
      id: id.value,
      petId: petId.value,
      name: name.value,
      dose: dose.value,
      startsOn: startsOn.value,
      endsOn: endsOn.value,
      times,
      notes: notes.value,
      active: row.active,
    });
  }

  return { value: result };
}

function readSettings(input: unknown): ReadResult<BackupSetting[]> {
  if (!Array.isArray(input)) return { error: 'Falta la lista de ajustes.' };

  const result: BackupSetting[] = [];
  const keys = new Set<string>();

  for (let i = 0; i < input.length; i++) {
    const row = input[i];
    const path = `ajustes[${i}]`;
    if (!isRecord(row)) return { error: `${path} no es un objeto.` };

    const key = readText(row.key, `${path}.key`, false);
    if ('error' in key) return key;
    if (keys.has(key.value)) return { error: `Hay un ajuste repetido (${key.value}).` };
    keys.add(key.value);
    if (typeof row.value !== 'string') {
      return { error: `${path}.value debe ser texto.` };
    }

    result.push({ key: key.value, value: row.value });
  }

  return { value: result };
}

/* ---------- Helpers de validación ---------- */

function readId(value: unknown, path: string): { value: string } | { error: string } {
  if (!isNonEmptyString(value) || value.length > MAX_ID) {
    return { error: `${path} debe ser un identificador válido.` };
  }
  return { value };
}

function readReference(
  value: unknown,
  path: string,
  petIds: Set<string>,
): { value: string } | { error: string } {
  const id = readId(value, path);
  if ('error' in id) return id;
  if (!petIds.has(id.value)) {
    return { error: `${path} apunta a una mascota que no está en la copia.` };
  }
  return id;
}

function readText(
  value: unknown,
  path: string,
  allowEmpty: boolean,
): { value: string } | { error: string } {
  if (typeof value !== 'string' || value.length > MAX_TEXT) {
    return { error: `${path} debe ser texto.` };
  }
  if (!allowEmpty && value.trim().length === 0) {
    return { error: `${path} no puede estar vacío.` };
  }
  return { value };
}

function readNullableText(
  value: unknown,
  path: string,
): { value: string | null } | { error: string } {
  if (value === null) return { value: null };
  return readText(value, path, true);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function fail(error: string): BackupValidation {
  return { ok: false, error };
}
