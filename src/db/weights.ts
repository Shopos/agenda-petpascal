import * as Crypto from 'expo-crypto';

import { db } from './client';
import { assertDay, assertKg, assertNonEmptyText } from './validation';
import type { Weight, WeightInput } from '@/types';

/**
 * Repositorio de pesos. Dato casual: el borrado y la edición son directos
 * (físicos), sin auditoría; la tabla v1 no tiene created_at/updated_at y no
 * hace falta añadirla para este uso.
 *
 * Se permiten varias mediciones el mismo día: cada una es una fila.
 */

interface WeightRow {
  id: string;
  pet_id: string;
  measured_at: string;
  kg: number;
  note: string | null;
}

function toWeight(row: WeightRow): Weight {
  return {
    id: row.id,
    petId: row.pet_id,
    measuredAt: row.measured_at,
    kg: row.kg,
    note: row.note,
  };
}

function normalizeWeightInput(input: WeightInput) {
  return {
    petId: assertNonEmptyText(input.petId, 'La mascota'),
    measuredAt: assertDay(input.measuredAt, 'La fecha de la medición'),
    kg: assertKg(input.kg),
    note: input.note?.trim() || null,
  };
}

/** Mediciones de una mascota, de la más reciente a la más antigua. */
export function listWeightsForPet(petId: string): Weight[] {
  return db
    .getAllSync<WeightRow>(
      `SELECT * FROM weights
       WHERE pet_id = ?
       ORDER BY measured_at DESC, id DESC`,
      petId,
    )
    .map(toWeight);
}

export function getWeight(id: string): Weight | null {
  const row = db.getFirstSync<WeightRow>('SELECT * FROM weights WHERE id = ?', id);
  return row ? toWeight(row) : null;
}

export function createWeight(input: WeightInput): Weight {
  const data = normalizeWeightInput(input);
  const id = Crypto.randomUUID();
  db.runSync(
    `INSERT INTO weights (id, pet_id, measured_at, kg, note) VALUES (?, ?, ?, ?, ?)`,
    id,
    data.petId,
    data.measuredAt,
    data.kg,
    data.note,
  );
  return getWeight(id)!;
}

export function updateWeight(id: string, input: WeightInput): Weight | null {
  const data = normalizeWeightInput(input);
  const updated = db.runSync(
    `UPDATE weights SET pet_id = ?, measured_at = ?, kg = ?, note = ? WHERE id = ?`,
    data.petId,
    data.measuredAt,
    data.kg,
    data.note,
    id,
  );
  return updated.changes > 0 ? getWeight(id) : null;
}

/** Borrado físico: es un dato casual y no necesita papelera. */
export function deleteWeight(id: string): boolean {
  return db.runSync('DELETE FROM weights WHERE id = ?', id).changes > 0;
}
