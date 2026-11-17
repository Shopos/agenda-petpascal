import { formatEventDate, timePart } from './dates';
import { EVENT_KIND_META, type Medication, type Pet, type PetEvent } from '@/types';

/**
 * Texto del resumen diario. Función pura: se calcula al programar los
 * próximos 7 días y no se verifica en tiempo real (decisión de diseño).
 *
 * - Sin pendientes hoy → null (no se envía nada).
 * - Una mascota → título `Hoy · Rocío` y sus pendientes en una línea.
 * - Dos o más → título con el conteo y una línea por mascota.
 * - `weekEventCount` añade el cierre semanal («Tienes N eventos más…»).
 */
export type DailySummary = { title: string; body: string };

export function buildDailySummary(
  day: string,
  pets: Pet[],
  /** Eventos pendientes de ese día (el llamador ya filtró por fecha). */
  events: PetEvent[],
  /** Pautas activas que cubren ese día (el llamador ya filtró). */
  medications: Medication[],
  /** Eventos pendientes de mañana a +7 días (excluye hoy y la medicación). */
  weekEventCount = 0,
): DailySummary | null {
  const petNames = new Map(pets.map((pet) => [pet.id, pet.name]));

  const itemsByPet = new Map<string, string[]>();

  for (const event of events) {
    const petName = petNames.get(event.petId);
    if (!petName) continue;
    const time = timePart(event.startsAt);
    const label = time ? `${event.title} ${time}` : event.title;
    append(itemsByPet, event.petId, label);
  }

  for (const medication of medications) {
    const petName = petNames.get(medication.petId);
    if (!petName) continue;
    if (!medication.times.length) continue;
    append(itemsByPet, medication.petId, `${medication.name} ${medication.times.join(' y ')}`);
  }

  if (itemsByPet.size === 0) return null;

  const weekly =
    weekEventCount > 0
      ? `\nTienes ${weekEventCount} ${weekEventCount === 1 ? 'evento' : 'eventos'} más durante la semana`
      : '';

  if (itemsByPet.size === 1) {
    const [petId, items] = [...itemsByPet.entries()][0];
    return {
      title: `Hoy · ${petNames.get(petId)}`,
      body: `${items.join(' · ')}${weekly}`,
    };
  }

  const body = [...itemsByPet.entries()]
    .map(([petId, items]) => `${petNames.get(petId)}: ${items.join(' · ')}`)
    .join('\n');
  return {
    title: `Hoy · ${itemsByPet.size} mascotas con pendientes`,
    body: `${body}${weekly}`,
  };
}

/** Etiqueta de cabecera para previsualizar en Ajustes. */
export function summarizeEvent(event: PetEvent): string {
  const time = timePart(event.startsAt);
  const kind = EVENT_KIND_META[event.kind];
  return time ? `${kind.emoji} ${event.title} ${time}` : `${kind.emoji} ${event.title}`;
}

/** Fecha legible para encabezados de preview ('12 nov'). */
export function formatSummaryDay(day: string): string {
  return formatEventDate(day);
}

function append(
  map: Map<string, string[]>,
  petId: string,
  value: string,
): void {
  const current = map.get(petId) ?? [];
  current.push(value);
  map.set(petId, current);
}
