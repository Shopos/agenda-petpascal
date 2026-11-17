import { DAY_RE } from './dates';

/**
 * Helpers puros del peso. El peso es un dato casual (post visita al veterinario):
 * nada de objetivos ni curvas, solo validar, formatear y comparar mediciones.
 */

/** Rango plausible para detectar tecleos erróneos (75 en vez de 7,5). */
export const KG_MIN = 0.01;
export const KG_MAX = 200;

/**
 * Acepta coma o punto como separador decimal y normaliza a punto.
 * Devuelve null si no es un número del rango plausible.
 */
export function parseKgInput(raw: string): number | null {
  const text = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const kg = Number(text);
  if (!Number.isFinite(kg) || kg < KG_MIN || kg > KG_MAX) return null;
  return kg;
}

/** 7.5 → '7,5 kg'; 7 → '7 kg'; 7.55 → '7,55 kg'. Coma decimal para la UI. */
export function formatKg(kg: number): string {
  const rounded = Math.round(kg * 100) / 100;
  return `${String(rounded).replace('.', ',')} kg`;
}

/** Diferencia entre dos mediciones (+/−) o null si no hay nada que mostrar. */
export function kgDelta(latest: number, previous: number): number | null {
  const delta = Math.round((latest - previous) * 100) / 100;
  // 'Sin cambios' no aporta: solo se muestra si hay diferencia real.
  return delta === 0 ? null : delta;
}

/** 0.3 → '+0,3 kg'; −0.3 → '−0,3 kg'. */
export function formatKgDelta(delta: number): string {
  const sign = delta > 0 ? '+' : '−';
  return `${sign}${formatKg(Math.abs(delta))}`;
}

/** Valida una fecha de medición ('YYYY-MM-DD' real del calendario). */
export function isValidMeasuredAt(value: string): boolean {
  if (!DAY_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const probe = new Date(year, month - 1, day);
  return (
    probe.getFullYear() === year && probe.getMonth() === month - 1 && probe.getDate() === day
  );
}
