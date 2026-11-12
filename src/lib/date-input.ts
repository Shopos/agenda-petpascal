import { isValid, parseISO } from 'date-fns';

/**
 * Máscaras de entrada para fecha y hora. El usuario solo teclea dígitos:
 * los separadores (`/` y `:`) se insertan solos, sin depender del teclado.
 *
 * Internamente el dominio sigue usando ISO ('YYYY-MM-DD' y 'HH:MM');
 * estas funciones convierten entre lo que se ve y lo que se guarda.
 */

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Convierte dígitos escritos en 'DD/MM/AAAA'. '12122026' → '12/12/2026'. */
export function maskDateInput(prev: string, next: string): string {
  // Pegado en ISO: '2026-12-12' → '12/12/2026'
  if (DAY_RE.test(next.trim())) {
    return formatDateInput(next.trim());
  }
  let digits = next.replace(/\D/g, '').slice(0, 8);
  // Retroceso sobre la barra autogenerada: borra también el dígito anterior.
  if (prev.endsWith('/') && next === prev.slice(0, -1)) {
    digits = digits.slice(0, -1);
  }
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 8);
  if (digits.length <= 2) return day;
  if (digits.length <= 4) return `${day}/${month}`;
  return `${day}/${month}/${year}`;
}

/** '12/12/2026' → '2026-12-12'. null si no es una fecha válida. */
export function parseDateInput(display: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display.trim());
  if (!match) return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return isValid(parseISO(`${iso}T00:00`)) ? iso : null;
}

/** 'YYYY-MM-DD' → 'DD/MM/AAAA'. '' para entradas vacías o inválidas. */
export function formatDateInput(iso: string): string {
  if (!DAY_RE.test(iso)) return '';
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Convierte dígitos escritos en 'HH:MM' (24 h).
 * '0930' → '09:30' · '1230' → '12:30' · '930' → '09:30'.
 *
 * Con 3 dígitos no se adivina: si la primera cifra puede ser decena de hora
 * (0-2), se muestra sin separador ('123' → '12:3') hasta que llegue el 4º
 * dígito; si no puede serlo ('930' → 93h es imposible), se completa a '09:30'.
 */
export function maskTimeInput(prev: string, next: string): string {
  let digits = next.replace(/\D/g, '').slice(0, 4);
  // Solo si se borró el separador autogenerado hay que quitar también el
  // dígito anterior; borrar un dígito normal no debe saltarse ninguno más.
  if (prev.endsWith(':') && next === prev.slice(0, -1)) {
    digits = digits.slice(0, -1);
  }
  if (digits.length <= 2) return digits;
  if (digits.length === 3) {
    if (Number(digits[0]) > 2) {
      // '930' solo puede ser 9:30 → se rellena con el cero a la izquierda.
      return `0${digits[0]}:${digits.slice(1)}`;
    }
    // '123' es ambiguo (12:34 en curso o 1:23): esperar el 4º dígito.
    return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

/** '9:30' o '09:30' → '09:30'. null si no es una hora válida (00-23, 00-59). */
export function parseTimeInput(display: string): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(display.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${match[2]}`;
}

/** 'HH:MM' tal cual (normalizado). '' para entradas vacías o inválidas. */
export function formatTimeInput(time: string): string {
  return parseTimeInput(time) ?? '';
}
