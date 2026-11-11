/**
 * Tipos del dominio, compartidos entre la capa de datos y las pantallas.
 */

export const SPECIES = ['perro', 'gato', 'ave', 'otro'] as const;
export type Species = (typeof SPECIES)[number];

/** M = macho, H = hembra. `null` = sin especificar. */
export type Sex = 'M' | 'H';

export type Pet = {
  id: string;
  name: string;
  species: Species;
  breed: string | null;
  birthdate: string | null; // 'AAAA-MM-DD'
  sex: Sex | null;
  photoUri: string | null;
  notes: string | null;
};

/** Datos que la UI envía al repositorio (sin campos de auditoría). */
export type PetInput = {
  name: string;
  species: Species;
  breed: string | null;
  birthdate: string | null;
  sex: Sex | null;
  photoUri: string | null;
  notes: string | null;
};

export const SPECIES_LABELS: Record<Species, string> = {
  perro: 'Perro',
  gato: 'Gato',
  ave: 'Ave',
  otro: 'Otro',
};
