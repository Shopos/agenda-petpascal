import * as Crypto from 'expo-crypto';

import { db } from './client';
import type { Pet, PetInput, Sex, Species } from '@/types';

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
    species: row.species as Species,
    breed: row.breed,
    birthdate: row.birthdate,
    sex: (row.sex as Sex | null) ?? null,
    photoUri: row.photo_uri,
    notes: row.notes,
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
  const now = new Date().toISOString();
  const id = Crypto.randomUUID();
  db.runSync(
    `INSERT INTO pets
       (id, name, species, breed, birthdate, sex, photo_uri, notes, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    id,
    input.name.trim(),
    input.species,
    input.breed,
    input.birthdate,
    input.sex,
    input.photoUri,
    input.notes,
    now,
    now,
  );
  return getPet(id)!;
}

export function updatePet(id: string, input: PetInput): Pet | null {
  const updated = db.runSync(
    `UPDATE pets
       SET name = ?, species = ?, breed = ?, birthdate = ?, sex = ?,
           photo_uri = ?, notes = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    input.name.trim(),
    input.species,
    input.breed,
    input.birthdate,
    input.sex,
    input.photoUri,
    input.notes,
    new Date().toISOString(),
    id,
  );
  return updated.changes > 0 ? getPet(id) : null;
}

/**
 * Marca la mascota como eliminada y devuelve la fila previa
 * (el llamador se encarga de limpiar la foto si procede).
 */
export function softDeletePet(id: string): Pet | null {
  const pet = getPet(id);
  if (!pet) return null;
  const now = new Date().toISOString();
  db.runSync('UPDATE pets SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id);
  return pet;
}
