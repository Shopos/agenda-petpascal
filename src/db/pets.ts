import * as Crypto from 'expo-crypto';

import { db } from './client';
import { normalizeStoredPhotoUri, resolvePhotoUri } from '@/lib/photos';
import { assertNonEmptyText, assertOptionalDay, assertSex, assertSpecies } from './validation';
import type { Pet, PetInput } from '@/types';

/**
 * Repositorio de mascotas. Solo SQL tipado; sin lógica de UI ni de ficheros.
 * Borrado lógico (deleted_at) para dejar la puerta abierta a una futura
 * sincronización sin perder historial.
 */

interface PetRow {
  id: string;
  name: string;
  species: string;
  breed: string | null;
  birthdate: string | null;
  sex: string | null;
  photo_uri: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function toPet(row: PetRow): Pet {
  return {
    id: row.id,
    name: row.name,
    species: assertSpecies(row.species),
    breed: row.breed,
    birthdate: row.birthdate,
    sex: assertSex(row.sex),
    photoUri: resolvePhotoUri(row.photo_uri),
    notes: row.notes,
  };
}

function normalizePetInput(input: PetInput) {
  return {
    name: assertNonEmptyText(input.name, 'El nombre'),
    species: assertSpecies(input.species),
    breed: input.breed?.trim() || null,
    birthdate: assertOptionalDay(input.birthdate, 'La fecha de nacimiento'),
    sex: assertSex(input.sex),
    photoUri: normalizeStoredPhotoUri(input.photoUri),
    notes: input.notes?.trim() || null,
  };
}

export function listPets(): Pet[] {
  return db
    .getAllSync<PetRow>(
      'SELECT * FROM pets WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE ASC',
    )
    .map(toPet);
}

export function countPets(): number {
  const row = db.getFirstSync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM pets WHERE deleted_at IS NULL',
  );
  return row?.n ?? 0;
}

export function getPet(id: string): Pet | null {
  const row = db.getFirstSync<PetRow>(
    'SELECT * FROM pets WHERE id = ? AND deleted_at IS NULL',
    id,
  );
  return row ? toPet(row) : null;
}

export function createPet(input: PetInput): Pet {
  const data = normalizePetInput(input);
  const now = new Date().toISOString();
  const id = Crypto.randomUUID();
  db.runSync(
    `INSERT INTO pets
       (id, name, species, breed, birthdate, sex, photo_uri, notes, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    id,
    data.name,
    data.species,
    data.breed,
    data.birthdate,
    data.sex,
    data.photoUri,
    data.notes,
    now,
    now,
  );
  return getPet(id)!;
}

export function updatePet(id: string, input: PetInput): Pet | null {
  const data = normalizePetInput(input);
  const updated = db.runSync(
    `UPDATE pets
       SET name = ?, species = ?, breed = ?, birthdate = ?, sex = ?,
           photo_uri = ?, notes = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    data.name,
    data.species,
    data.breed,
    data.birthdate,
    data.sex,
    data.photoUri,
    data.notes,
    new Date().toISOString(),
    id,
  );
  return updated.changes > 0 ? getPet(id) : null;
}

/**
 * Borrado lógico de la mascota y sus datos asociados, en una sola transacción.
 * Devuelve la mascota previa (con URI de foto resuelta) para que el llamador
 * pueda borrar el archivo después de confirmar la transacción.
 */
export function softDeletePet(id: string): Pet | null {
  const pet = getPet(id);
  if (!pet) return null;
  const now = new Date().toISOString();
  db.withTransactionSync(() => {
    db.runSync(
      'UPDATE pets SET deleted_at = ?, updated_at = ?, photo_uri = NULL WHERE id = ? AND deleted_at IS NULL',
      now,
      now,
      id,
    );
    db.runSync(
      'UPDATE events SET deleted_at = ?, updated_at = ? WHERE pet_id = ? AND deleted_at IS NULL',
      now,
      now,
      id,
    );
    db.runSync(
      'UPDATE medications SET deleted_at = ?, updated_at = ? WHERE pet_id = ? AND deleted_at IS NULL',
      now,
      now,
      id,
    );
    // weights no tiene deleted_at: borrado físico.
    db.runSync('DELETE FROM weights WHERE pet_id = ?', id);
  });
  return pet;
}
