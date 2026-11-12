import {
  addMonths,
  differenceInCalendarDays,
  format,
  intervalToDuration,
  isValid,
  parseISO,
} from 'date-fns';
import { es } from 'date-fns/locale';

/**
 * Convención de fechas del dominio:
 * - `starts_at` guarda 'YYYY-MM-DD' (evento de todo el día) o 'YYYY-MM-DDTHH:mm'.
 * - Las comparaciones por día se hacen sobre los 10 primeros caracteres,
 *   que ordenan lexicográficamente de forma fiable.
 */

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function datePart(iso: string): string {
  return iso.slice(0, 10);
}

export function timePart(iso: string): string | null {
  return iso.includes('T') ? iso.slice(11, 16) : null;
}

/** Fecha de hoy desplazada N días, para rangos (p. ej. próximos 7 días). */
export function dayOffsetISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return format(d, 'yyyy-MM-dd');
}

/** Desplaza una fecha del dominio N meses, conservando la hora si la hay. */
export function shiftMonths(iso: string, months: number): string {
  const time = timePart(iso);
  const base = parseISO(`${datePart(iso)}T00:00`);
  const next = addMonths(base, months);
  const dateStr = format(next, 'yyyy-MM-dd');
  return time ? `${dateStr}T${time}` : dateStr;
}

/** 'Hoy', 'Mañana', 'en X días', 'hace X días'… para chips de urgencia. */
/** ¿Es una fecha válida del dominio ('YYYY-MM-DD' opcionalmente con 'THH:mm')? */
export function isValidEventDateTime(iso: string): boolean {
  return DAY_RE.test(datePart(iso)) && isValid(parseDate(iso));
}

export function relativeDayLabel(iso: string): string {
  if (!isValidEventDateTime(iso)) return '';
  const diff = differenceInCalendarDays(parseDate(iso), parseDate(todayISO()));
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Mañana';
  if (diff === -1) return 'Ayer';
  return diff > 0 ? `en ${diff} días` : `hace ${-diff} días`;
}

export function formatEventDate(iso: string): string {
  // Datos mal guardados (p. ej. de una sesión antigua): mostrar el valor crudo
  // y avisar en el log en vez de romper la pantalla. Así el evento sigue siendo
  // editable/borrable desde la app.
  if (!isValidEventDateTime(iso)) {
    console.warn(`formatEventDate: starts_at inválido en la BD: "${iso}"`);
    return iso.trim() || 'Fecha inválida';
  }
  const base = format(parseDate(iso), 'd MMM yyyy', { locale: es });
  const time = timePart(iso);
  return time ? `${base} · ${time}` : base;
}

/** Edad legible: '3 años y 2 meses', '5 meses', '12 días'… */
export function formatAge(birthdate: string | null): string | null {
  if (!birthdate || !DAY_RE.test(birthdate)) return null;
  const start = parseISO(`${birthdate}T00:00`);
  if (!isValid(start)) return null;

  const { years, months, days } = intervalToDuration({ start, end: new Date() });
  if ((years ?? 0) > 0) {
    const y = `${years} ${years === 1 ? 'año' : 'años'}`;
    return (months ?? 0) > 0 ? `${y} y ${months} ${months === 1 ? 'mes' : 'meses'}` : y;
  }
  if ((months ?? 0) > 0) {
    return `${months} ${months === 1 ? 'mes' : 'meses'}`;
  }
  return `${days ?? 0} días`;
}

export function formatCost(cents: number | null): string | null {
  if (cents == null) return null;
  return `${(cents / 100).toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function parseDate(day: string): Date {
  return parseISO(`${day}T00:00`);
}
