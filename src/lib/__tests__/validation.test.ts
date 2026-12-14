import { describe, expect, it } from 'vitest';

import {
  assertCost,
  assertDay,
  assertEventDateTime,
  assertKg,
  assertNonEmptyText,
} from '@/db/validation';

describe('validación db', () => {
  it('assertNonEmptyText recorta y rechaza vacío', () => {
    expect(assertNonEmptyText('  Luna  ', 'Nombre')).toBe('Luna');
    expect(() => assertNonEmptyText('   ', 'Nombre')).toThrow(/obligatorio/);
  });

  it('assertDay acepta fechas válidas y rechaza inválidas', () => {
    expect(assertDay('2026-12-14', 'Fecha')).toBe('2026-12-14');
    expect(() => assertDay('14/12/2026', 'Fecha')).toThrow();
    expect(() => assertDay('2026-02-31', 'Fecha')).toThrow();
  });

  it('assertEventDateTime acepta día u hora válida', () => {
    expect(assertEventDateTime('2026-12-14')).toBe('2026-12-14');
    expect(assertEventDateTime('2026-12-14T09:30')).toBe('2026-12-14T09:30');
    expect(() => assertEventDateTime('2026-12-14T9:30')).toThrow();
    expect(() => assertEventDateTime('2026-12-14T24:00')).toThrow();
  });

  it('assertCost acepta null/enteros y rechaza negativos/decimales', () => {
    expect(assertCost(null)).toBeNull();
    expect(assertCost(0)).toBe(0);
    expect(assertCost(1500)).toBe(1500);
    expect(() => assertCost(-1)).toThrow();
    expect(() => assertCost(1.5)).toThrow();
  });

  it('assertKg acepta rangos plausibles', () => {
    expect(assertKg(4.2)).toBe(4.2);
    expect(() => assertKg(0)).toThrow();
    expect(() => assertKg(-1)).toThrow();
    expect(() => assertKg(201)).toThrow();
  });
});
