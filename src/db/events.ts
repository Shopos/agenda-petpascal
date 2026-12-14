import * as Crypto from 'expo-crypto';

import { db } from './client';
import { datePart, shiftMonths, todayISO } from '@/lib/dates';
import { assertCost, assertEventDateTime, assertEventKind, assertNonEmptyText, assertRecurrence } from './validation';
import type { EventKind, PetEvent, PetEventInput, Recurrence } from '@/types';

/**
 * Repositorio de eventos. Todos los pendientes se consultan con
 * `done_at IS NULL`; los hechos solo aparecen en el historial.
 *
 * La recurrencia no genera instancias futuras por adelantado: al marcar un
 * evento como hecho se crea la siguiente ocurrencia. La agenda solo contiene
 * fechas reales y es trivial de exportar/auditar.
 */

const PENDING = `e.deleted_at IS NULL AND e.done_at IS NULL AND p.deleted_at IS NULL`;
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
  cost: number | null;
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
    cost: row.cost,
    doneAt: row.done_at,
  };
}

function normalizeEventInput(input: PetEventInput) {
  return {
    petId: input.petId,
    kind: assertEventKind(input.kind),
    title: assertNonEmptyText(input.title, 'El título'),
    startsAt: assertEventDateTime(input.startsAt),
    recurrence: assertRecurrence(input.recurrence),
    notes: input.notes?.trim() || null,
    cost: assertCost(input.cost),
  };
}

/* ---------- Consultas de agenda ---------- */

/** Pendientes con fecha anterior a `day` (inclusive negativo: estrictamente antes). */
export function listOverdueEvents(day: string): PetEvent[] {
  return db
    .getAllSync<EventRow>(
      `SELECT e.* FROM events e
       JOIN pets p ON p.id = e.pet_id
       WHERE ${PENDING} AND substr(e.starts_at, 1, 10) < ?
       ORDER BY e.starts_at ASC`,
      day,
    )
    .map(toEvent);
}

export function listEventsOnDay(day: string): PetEvent[] {
  return db
    .getAllSync<EventRow>(
      `SELECT e.* FROM events e
       JOIN pets p ON p.id = e.pet_id
       WHERE ${PENDING} AND substr(e.starts_at, 1, 10) = ?
       ORDER BY e.starts_at ASC`,
      day,
    )
    .map(toEvent);
}

/** Pendientes entre dos días, ambos inclusive. */
export function listUpcomingEvents(fromDay: string, toDay: string): PetEvent[] {
  return db
    .getAllSync<EventRow>(
      `SELECT e.* FROM events e
       JOIN pets p ON p.id = e.pet_id
       WHERE ${PENDING}
         AND substr(e.starts_at, 1, 10) >= ? AND substr(e.starts_at, 1, 10) <= ?
       ORDER BY e.starts_at ASC`,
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
       SELECT e.*, ROW_NUMBER() OVER (PARTITION BY e.pet_id ORDER BY e.starts_at ASC) AS rn
       FROM events e
       JOIN pets p ON p.id = e.pet_id
       WHERE ${PENDING} AND substr(e.starts_at, 1, 10) >= ?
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
  const data = normalizeEventInput(input);
  const now = new Date().toISOString();
  const id = Crypto.randomUUID();
  db.runSync(
    `INSERT INTO events
       (id, pet_id, kind, title, starts_at, ends_at, recurrence, notes, cost,
        done_at, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL, ?, ?, NULL)`,
    id,
    data.petId,
    data.kind,
    data.title,
    data.startsAt,
    data.recurrence,
    data.notes,
    data.cost,
    now,
    now,
  );
  return getEvent(id)!;
}

export function updateEvent(id: string, input: PetEventInput): PetEvent | null {
  const data = normalizeEventInput(input);
  const updated = db.runSync(
    `UPDATE events
       SET pet_id = ?, kind = ?, title = ?, starts_at = ?, recurrence = ?,
           notes = ?, cost = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    data.petId,
    data.kind,
    data.title,
    data.startsAt,
    data.recurrence,
    data.notes,
    data.cost,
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
    `SELECT COUNT(*) AS n
     FROM events e
     JOIN pets p ON p.id = e.pet_id
     WHERE e.deleted_at IS NULL AND p.deleted_at IS NULL`,
  );
  return row?.n ?? 0;
}

/* ---------- Completar eventos ---------- */

export type MarkDoneResult = { done: PetEvent; next: PetEvent | null };

/**
 * Marca el evento como hecho. Si tiene recurrencia, crea la siguiente
 * ocurrencia desplazando la fecha original; si esa fecha ya quedó en el
 * pasado (p. ej. se completa con retraso), se adelanta hasta el futuro.
 * Todo ocurre en una transacción: o se completa y se crea la siguiente, o no.
 */
export function markEventDone(id: string): MarkDoneResult | null {
  const event = getEvent(id);
  if (!event || event.doneAt) return null;

  const now = new Date().toISOString();
  let next: PetEvent | null = null;

  db.withTransactionSync(() => {
    db.runSync(
      'UPDATE events SET done_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL AND done_at IS NULL',
      now,
      now,
      id,
    );

    if (event.recurrence) {
      const months = RECURRENCE_MONTHS[event.recurrence];
      let nextStartsAt = shiftMonths(event.startsAt, months);
      while (datePart(nextStartsAt) < todayISO()) {
        nextStartsAt = shiftMonths(nextStartsAt, months);
      }
      const nextId = Crypto.randomUUID();
      const nextNow = new Date().toISOString();
      db.runSync(
        `INSERT INTO events
           (id, pet_id, kind, title, starts_at, ends_at, recurrence, notes, cost,
            done_at, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, NULL, NULL, ?, ?, NULL)`,
        nextId,
        event.petId,
        event.kind,
        event.title,
        nextStartsAt,
        event.recurrence,
        nextNow,
        nextNow,
      );
      const row = db.getFirstSync<EventRow>('SELECT * FROM events WHERE id = ?', nextId);
      next = row ? toEvent(row) : null;
    }
  });

  return { done: { ...event, doneAt: now }, next };
}
