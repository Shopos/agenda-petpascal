import * as Crypto from 'expo-crypto';

import { db } from './client';
import { DAY_RE } from '@/lib/dates';
import { normalizeMedicationTimes } from '@/lib/medication';
import { assertDay, assertNonEmptyText, assertOptionalDay } from './validation';
import type { Medication, MedicationInput } from '@/types';

/**
 * Repositorio de medicación pautada. Sin dosis generadas: la pauta es la
 * fuente de verdad y los avisos se expanden desde ella al programar.
 *
 * `active` permite pausar sin borrar; `deleted_at` mantiene la coherencia con
 * el resto de tablas.
 */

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
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function toMedication(row: MedicationRow): Medication {
  let times: string[] = [];
  try {
    const parsed = JSON.parse(row.times);
    if (Array.isArray(parsed)) times = parsed.filter((t) => typeof t === 'string');
  } catch (error) {
    console.warn(`medications.times corrupto (${row.id}): "${row.times}"`, error);
  }
  return {
    id: row.id,
    petId: row.pet_id,
    name: row.name,
    dose: row.dose,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    times,
    notes: row.notes,
    active: row.active === 1,
  };
}

function normalizeMedicationInput(input: MedicationInput) {
  const times = normalizeMedicationTimes(input.times);
  if (!times) {
    throw new Error('La medicación debe tener entre 1 y 3 horas válidas (HH:mm).');
  }
  const startsOn = assertDay(input.startsOn, 'La fecha de inicio');
  const endsOn = assertOptionalDay(input.endsOn, 'La fecha de fin');
  if (endsOn && endsOn < startsOn) {
    throw new Error('La fecha de fin no puede ser anterior al inicio.');
  }
  return {
    petId: input.petId,
    name: assertNonEmptyText(input.name, 'El nombre del medicamento'),
    dose: assertNonEmptyText(input.dose, 'La dosis'),
    startsOn,
    endsOn,
    times,
    notes: input.notes?.trim() || null,
  };
}

const COLUMNS = `id, pet_id, name, dose, starts_on, ends_on, times, notes, active`;

/** Pautas de una mascota: activas primero, por inicio más reciente. */
export function listMedicationsForPet(petId: string): Medication[] {
  return db
    .getAllSync<MedicationRow>(
      `SELECT ${COLUMNS} FROM medications
       WHERE pet_id = ? AND deleted_at IS NULL
       ORDER BY active DESC, starts_on DESC, name COLLATE NOCASE ASC`,
      petId,
    )
    .map(toMedication);
}

/** Todas las pautas activas de mascotas activas (para «Hoy» y avisos). */
export function listActiveMedications(): Medication[] {
  return db
    .getAllSync<MedicationRow>(
      `SELECT m.id, m.pet_id, m.name, m.dose, m.starts_on, m.ends_on, m.times, m.notes, m.active,
              m.created_at, m.updated_at, m.deleted_at
       FROM medications m
       JOIN pets p ON p.id = m.pet_id
       WHERE m.deleted_at IS NULL AND m.active = 1 AND p.deleted_at IS NULL
       ORDER BY m.starts_on ASC`,
    )
    .map(toMedication);
}

export function getMedication(id: string): Medication | null {
  const row = db.getFirstSync<MedicationRow>(
    `SELECT ${COLUMNS} FROM medications WHERE id = ? AND deleted_at IS NULL`,
    id,
  );
  return row ? toMedication(row) : null;
}

export function createMedication(input: MedicationInput): Medication {
  const data = normalizeMedicationInput(input);
  const now = new Date().toISOString();
  const id = Crypto.randomUUID();
  db.runSync(
    `INSERT INTO medications
       (${COLUMNS}, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, NULL)`,
    id,
    data.petId,
    data.name,
    data.dose,
    data.startsOn,
    data.endsOn,
    JSON.stringify(data.times),
    data.notes,
    now,
    now,
  );
  return getMedication(id)!;
}

export function updateMedication(id: string, input: MedicationInput): Medication | null {
  const data = normalizeMedicationInput(input);
  const updated = db.runSync(
    `UPDATE medications
       SET name = ?, dose = ?, starts_on = ?, ends_on = ?, times = ?, notes = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    data.name,
    data.dose,
    data.startsOn,
    data.endsOn,
    JSON.stringify(data.times),
    data.notes,
    new Date().toISOString(),
    id,
  );
  return updated.changes > 0 ? getMedication(id) : null;
}

/** Pausar/reactivar sin borrar la pauta. */
export function setMedicationActive(id: string, active: boolean): Medication | null {
  db.runSync(
    'UPDATE medications SET active = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    active ? 1 : 0,
    new Date().toISOString(),
    id,
  );
  return getMedication(id);
}

/** Borrado lógico; el llamador cancela sus notificaciones. */
export function softDeleteMedication(id: string): Medication | null {
  const medication = getMedication(id);
  if (!medication) return null;
  const now = new Date().toISOString();
  db.runSync(
    'UPDATE medications SET deleted_at = ?, updated_at = ? WHERE id = ?',
    now,
    now,
    id,
  );
  return medication;
}

/** Filtra las pautas que cubren un día dado ('YYYY-MM-DD'). */
export function medicationsOnDay(medications: Medication[], day: string): Medication[] {
  if (!DAY_RE.test(day)) return [];
  return medications.filter(
    (medication) =>
      medication.active && day >= medication.startsOn && (!medication.endsOn || day <= medication.endsOn),
  );
}
