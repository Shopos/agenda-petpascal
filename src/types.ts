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

export const SPECIES_EMOJI: Record<Species, string> = {
  perro: '🐶',
  gato: '🐱',
  ave: '🐦',
  otro: '🐾',
};

/* ---------- Pesos ---------- */

export type Weight = {
  id: string;
  petId: string;
  /** 'YYYY-MM-DD' (dato casual: sin hora). */
  measuredAt: string;
  kg: number;
  note: string | null;
};

export type WeightInput = {
  petId: string;
  measuredAt: string;
  kg: number;
  note: string | null;
};

/* ---------- Medicación pautada ---------- */

export type Medication = {
  id: string;
  petId: string;
  name: string;
  /** Texto libre: '1 comprimido', '0,5 ml'… */
  dose: string;
  /** 'YYYY-MM-DD'. */
  startsOn: string;
  /** 'YYYY-MM-DD' o null = hasta desactivarla. */
  endsOn: string | null;
  /** 1–3 horas fijas del día, 'HH:mm' y ordenadas. */
  times: string[];
  notes: string | null;
  /** Pausar no es borrar. */
  active: boolean;
};

export type MedicationInput = {
  petId: string;
  name: string;
  dose: string;
  startsOn: string;
  endsOn: string | null;
  times: string[];
  notes: string | null;
};

/* ---------- Eventos de la agenda ---------- */

export const EVENT_KINDS = ['vet', 'vaccine', 'deworming', 'note', 'task'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/** Recurrencia en meses, solo para vacunas y desparasitación. */
export const RECURRENCES = ['3M', '6M', '12M'] as const;
export type Recurrence = (typeof RECURRENCES)[number];

export type PetEvent = {
  id: string;
  petId: string;
  kind: EventKind;
  title: string;
  /** 'YYYY-MM-DD' (todo el día) o 'YYYY-MM-DDTHH:mm'. */
  startsAt: string;
  recurrence: Recurrence | null;
  notes: string | null;
  /** Costo en pesos CLP (entero). */
  cost: number | null;
  doneAt: string | null;
};

export type PetEventInput = {
  petId: string;
  kind: EventKind;
  title: string;
  startsAt: string;
  recurrence: Recurrence | null;
  notes: string | null;
  /** Costo en pesos CLP (entero). */
  cost: number | null;
};

export const RECURRENCE_LABELS: Record<Recurrence, string> = {
  '3M': 'Cada 3 meses',
  '6M': 'Cada 6 meses',
  '12M': 'Cada año',
};

export const EVENT_KIND_META: Record<
  EventKind,
  {
    label: string;
    emoji: string;
    defaultTitle: string;
    allowsTime: boolean;
    allowsRecurrence: boolean;
    allowsCost: boolean;
    defaultRecurrence?: Recurrence;
  }
> = {
  vet: {
    label: 'Cita vet',
    emoji: '🩺',
    defaultTitle: 'Cita veterinaria',
    allowsTime: true,
    allowsRecurrence: false,
    allowsCost: true,
  },
  vaccine: {
    label: 'Vacuna',
    emoji: '💉',
    defaultTitle: 'Vacuna',
    allowsTime: false,
    allowsRecurrence: true,
    allowsCost: false,
    defaultRecurrence: '12M',
  },
  deworming: {
    label: 'Desparasitación',
    emoji: '🪱',
    defaultTitle: 'Desparasitación',
    allowsTime: false,
    allowsRecurrence: true,
    allowsCost: false,
    defaultRecurrence: '3M',
  },
  note: {
    label: 'Nota',
    emoji: '📝',
    defaultTitle: 'Nota',
    allowsTime: false,
    allowsRecurrence: false,
    allowsCost: false,
  },
  task: {
    label: 'Tarea',
    emoji: '📌',
    defaultTitle: 'Tarea',
    allowsTime: false,
    allowsRecurrence: false,
    allowsCost: false,
  },
};

