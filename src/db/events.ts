import * as Crypto from 'expo-crypto';

import { db } from './client';
import { datePart, shiftMonths, todayISO } from '@/lib/dates';
import type { EventKind, PetEvent, PetEventInput, Recurrence } from '@/types';

/**
 * Repositorio de eventos. Todos los pendientes se consultan con
 * `done_at IS NULL`; los hechos solo aparecen en el historial.
 *
 * La recurrencia no genera instancias futuras por adelantado: al marcar un
 * evento como hecho se crea la siguiente ocurrencia. La agenda solo contiene
 * fechas reales y es trivial de exportar/auditar.
 */

const PENDING = `deleted_at IS NULL AND done_at IS NULL`;
const RECURRENCE_MONTHS: Record<Recurrence, number> = { '3M': 3, '6M': 6, '12M': 12 };

interface EventRow {
  id: string;
  pet_id: string;
  kind: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  recurrence: string | null;
  notes: string | null;
  cost_cents: number | null;
  done_at: string | null;
}

function toEvent(row: EventRow): PetEvent {
  return {
    id: row.id,
    petId: row.pet_id,
    kind: row.kind as EventKind,
    title: row.title,
    startsAt: row.starts_at,
    recurrence: (row.recurrence as Recurrence | null) ?? null,
    notes: row.notes,
    costCents: row.cost_cents,
    doneAt: row.done_at,
  };
}

/* ---------- Consultas de agenda ---------- */

/** Pendientes con fecha anterior a `day` (inclusive negativo: estrictamente antes). */
export function listOverdueEvents(day: string): PetEvent[] {
  return db
    .getAllSync<EventRow>(
      `SELECT * FROM events
       WHERE ${PENDING} AND substr(starts_at, 1, 10) < ?
       ORDER BY starts_at ASC`,
      day,
    )
    .map(toEvent);
}

export function listEventsOnDay(day: string): PetEvent[] {
  return db
    .getAllSync<EventRow>(
      `SELECT * FROM events
       WHERE ${PENDING} AND substr(starts_at, 1, 10) = ?
       ORDER BY starts_at ASC`,
      day,
    )
    .map(toEvent);
}

/** Pendientes entre dos días, ambos inclusive. */
export function listUpcomingEvents(fromDay: string, toDay: string): PetEvent[] {
  return db
    .getAllSync<EventRow>(
      `SELECT * FROM events
       WHERE ${PENDING}
         AND substr(starts_at, 1, 10) >= ? AND substr(starts_at, 1, 10) <= ?
       ORDER BY starts_at ASC`,
      fromDay,
      toDay,
    )
    .map(toEvent);
}

/** Historial completo de una mascota, del más reciente al más antiguo. */
export function listEventsForPet(petId: string, kind?: EventKind): PetEvent[] {
  const where = kind ? 'AND kind = ?' : '';
  const params = kind ? [petId, kind] : [petId];
  return db
    .getAllSync<EventRow>(
      `SELECT * FROM events
       WHERE deleted_at IS NULL AND pet_id = ? ${where}
       ORDER BY starts_at DESC`,
      ...params,
    )
    .map(toEvent);
}

/** Próximo evento pendiente de cada mascota (para la lista de mascotas). */
export function nextEventsPerPet(): Record<string, PetEvent> {
  const rows = db.getAllSync<EventRow>(
    `SELECT * FROM (
       SELECT *, ROW_NUMBER() OVER (PARTITION BY pet_id ORDER BY starts_at ASC) AS rn
       FROM events
       WHERE ${PENDING} AND substr(starts_at, 1, 10) >= ?
     ) WHERE rn = 1`,
    todayISO(),
  );
  const result: Record<string, PetEvent> = {};
  for (const row of rows) result[row.pet_id] = toEvent(row);
  return result;
}

/* ---------- CRUD ---------- */

export function getEvent(id: string): PetEvent | null {
  const row = db.getFirstSync<EventRow>(
    'SELECT * FROM events WHERE id = ? AND deleted_at IS NULL',
    id,
  );
  return row ? toEvent(row) : null;
}

export function createEvent(input: PetEventInput): PetEvent {
  const now = new Date().toISOString();
  const id = Crypto.randomUUID();
  db.runSync(
    `INSERT INTO events
       (id, pet_id, kind, title, starts_at, ends_at, recurrence, notes, cost_cents,
        done_at, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL, ?, ?, NULL)`,
    id,
    input.petId,
    input.kind,
    input.title.trim(),
    input.startsAt,
    input.recurrence,
    input.notes,
    input.costCents,
    now,
    now,
  );
  return getEvent(id)!;
}

export function updateEvent(id: string, input: PetEventInput): PetEvent | null {
  const updated = db.runSync(
    `UPDATE events
       SET pet_id = ?, kind = ?, title = ?, starts_at = ?, recurrence = ?,
           notes = ?, cost_cents = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    input.petId,
    input.kind,
    input.title.trim(),
    input.startsAt,
    input.recurrence,
    input.notes,
    input.costCents,
    new Date().toISOString(),
    id,
  );
  return updated.changes > 0 ? getEvent(id) : null;
}

export function softDeleteEvent(id: string): boolean {
  const now = new Date().toISOString();
  const updated = db.runSync(
    'UPDATE events SET deleted_at = ?, updated_at = ? WHERE id = ?',
    now,
    now,
    id,
  );
  return updated.changes > 0;
}

export function countEvents(): number {
  const row = db.getFirstSync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM events WHERE deleted_at IS NULL',
  );
  return row?.n ?? 0;
}

/* ---------- Completar eventos ---------- */

export type MarkDoneResult = { done: PetEvent; next: PetEvent | null };

/**
 * Marca el evento como hecho. Si tiene recurrencia, crea la siguiente
 * ocurrencia desplazando la fecha original; si esa fecha ya quedó en el
 * pasado (p. ej. se completa con retraso), se adelanta hasta el futuro.
 */
export function markEventDone(id: string): MarkDoneResult | null {
  const event = getEvent(id);
  if (!event || event.doneAt) return null;

  const now = new Date().toISOString();
  db.runSync(
    'UPDATE events SET done_at = ?, updated_at = ? WHERE id = ?',
    now,
    now,
    id,
  );

  let next: PetEvent | null = null;
  if (event.recurrence) {
    const months = RECURRENCE_MONTHS[event.recurrence];
    let nextStartsAt = shiftMonths(event.startsAt, months);
    while (datePart(nextStartsAt) < todayISO()) {
      nextStartsAt = shiftMonths(nextStartsAt, months);
    }
    next = createEvent({
      petId: event.petId,
      kind: event.kind,
      title: event.title,
      startsAt: nextStartsAt,
      recurrence: event.recurrence,
      notes: null,
      costCents: null,
    });
  }

  return { done: { ...event, doneAt: now }, next };
}
