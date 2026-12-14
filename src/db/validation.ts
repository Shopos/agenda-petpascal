import { isValid, parseISO } from 'date-fns';

import { DAY_RE, TIME_RE } from '@/lib/dates';
import {
  EVENT_KINDS,
  RECURRENCES,
  SPECIES,
  type EventKind,
  type Recurrence,
  type Sex,
  type Species,
} from '@/types';

export function assertNonEmptyText(value: string, field: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new Error(`${field} es obligatorio.`);
  return trimmed;
}

export function assertDay(value: string, field: string): string {
  if (!DAY_RE.test(value) || !isValid(parseISO(`${value}T00:00`))) {
    throw new Error(`${field} debe tener formato YYYY-MM-DD.`);
  }
  return value;
}

export function assertEventDateTime(value: string): string {
  const day = value.slice(0, 10);
  if (!DAY_RE.test(day) || !isValid(parseISO(`${day}T00:00`))) {
    throw new Error('La fecha del evento no es válida.');
  }
  if (value.length === 10) return value;
  if (value.length !== 16 || value[10] !== 'T') {
    throw new Error('La fecha/hora del evento no es válida.');
  }
  const time = value.slice(11, 16);
  if (!TIME_RE.test(time)) throw new Error('La hora del evento no es válida.');
  return value;
}

export function assertCost(value: number | null): number | null {
  if (value == null) return null;
  if (!Number.isInteger(value) || value < 0) {
    throw new Error('El costo debe ser un entero mayor o igual a 0.');
  }
  return value;
}

export function assertKg(value: number): number {
  if (!Number.isFinite(value) || value <= 0 || value > 200) {
    throw new Error('El peso debe ser un número mayor a 0 y menor o igual a 200 kg.');
  }
  return value;
}

export function assertSpecies(value: string): Species {
  if (!SPECIES.includes(value as Species)) throw new Error('Especie no válida.');
  return value as Species;
}

export function assertSex(value: string | null): Sex | null {
  if (value == null) return null;
  if (value !== 'M' && value !== 'H') throw new Error('Sexo no válido.');
  return value;
}

export function assertOptionalDay(value: string | null, field: string): string | null {
  if (value == null) return null;
  return assertDay(value, field);
}

export function assertEventKind(value: string): EventKind {
  if (!EVENT_KINDS.includes(value as EventKind)) throw new Error('Tipo de evento no válido.');
  return value as EventKind;
}

export function assertRecurrence(value: string | null): Recurrence | null {
  if (value == null) return null;
  if (!RECURRENCES.includes(value as Recurrence)) throw new Error('Recurrencia no válida.');
  return value as Recurrence;
}
