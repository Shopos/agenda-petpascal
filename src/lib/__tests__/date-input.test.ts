import { describe, expect, it } from 'vitest';

import {
  formatDateInput,
  maskDateInput,
  maskTimeInput,
  parseDateInput,
  parseTimeInput,
} from '../date-input';

/**
 * Contrato fijado tras los bugs de Fase 1: los separadores se insertan solos
 * y el retroceso nunca se queda atascado en `/` o `:`.
 */
describe('maskDateInput', () => {
  it('completa la fecha con solo dígitos', () => {
    expect(maskDateInput('', '12122026')).toBe('12/12/2026');
    expect(maskDateInput('', '123')).toBe('12/3');
    expect(maskDateInput('', '1212')).toBe('12/12');
  });

  it('acepta ISO pegado', () => {
    expect(maskDateInput('', '2026-12-12')).toBe('12/12/2026');
  });

  it('ignora caracteres no numéricos', () => {
    expect(maskDateInput('', '12a3b4')).toBe('12/34');
  });

  it('retrocede sin atascarse en las barras', () => {
    expect(maskDateInput('12/12/2026', '12/12/202')).toBe('12/12/202');
    // Retroceso sobre la barra autogenerada borra también el dígito anterior.
    expect(maskDateInput('12/12', '12/1')).toBe('12/1');
  });
});

describe('parseDateInput', () => {
  it('valida el calendario real', () => {
    expect(parseDateInput('31/02/2026')).toBeNull();
    expect(parseDateInput('12/12/2026')).toBe('2026-12-12');
    expect(parseDateInput('12/13/2026')).toBeNull();
  });

  it('exige el formato completo', () => {
    expect(parseDateInput('12/12')).toBeNull();
    expect(parseDateInput('')).toBeNull();
  });
});

describe('formatDateInput', () => {
  it('convierte ISO a pantalla', () => {
    expect(formatDateInput('2026-12-12')).toBe('12/12/2026');
    expect(formatDateInput('no-es-fecha')).toBe('');
  });
});

describe('maskTimeInput', () => {
  it('rellena el cero cuando la primera cifra no puede ser decena de hora', () => {
    expect(maskTimeInput('', '930')).toBe('09:30');
    expect(maskTimeInput('', '0930')).toBe('09:30');
  });

  it('no adivina con 3 dígitos y decena ≤ 2', () => {
    expect(maskTimeInput('', '123')).toBe('12:3');
    expect(maskTimeInput('12:3', '1230')).toBe('12:30');
  });

  it('retrocede de forma natural', () => {
    expect(maskTimeInput('09:30', '09:3')).toBe('09:3');
    expect(maskTimeInput('09:3', '09')).toBe('09');
  });
});

describe('parseTimeInput', () => {
  it('valida rangos de hora y minuto', () => {
    expect(parseTimeInput('24:00')).toBeNull();
    expect(parseTimeInput('12:60')).toBeNull();
    expect(parseTimeInput('09:30')).toBe('09:30');
    expect(parseTimeInput('23:59')).toBe('23:59');
  });
});
