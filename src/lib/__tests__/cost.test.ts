import { describe, expect, it } from 'vitest';

import { parseCostInput } from '@/lib/cost';

describe('parseCostInput', () => {
  it('devuelve null para vacío', () => {
    expect(parseCostInput('')).toBeNull();
    expect(parseCostInput('   ')).toBeNull();
  });

  it('acepta enteros simples', () => {
    expect(parseCostInput('0')).toBe(0);
    expect(parseCostInput('1500')).toBe(1500);
    expect(parseCostInput('12000')).toBe(12000);
  });

  it('acepta separadores de miles válidos', () => {
    expect(parseCostInput('1.500')).toBe(1500);
    expect(parseCostInput('1,500')).toBe(1500);
    expect(parseCostInput('12.345.678')).toBe(12345678);
    expect(parseCostInput('12,345,678')).toBe(12345678);
  });

  it('rechaza decimales ambiguos', () => {
    expect(parseCostInput('1.5')).toBe('invalid');
    expect(parseCostInput('1,5')).toBe('invalid');
    expect(parseCostInput('1.50')).toBe('invalid');
    expect(parseCostInput('1.500,50')).toBe('invalid');
    expect(parseCostInput('1500.5')).toBe('invalid');
  });

  it('rechaza texto no numérico', () => {
    expect(parseCostInput('abc')).toBe('invalid');
    expect(parseCostInput('$1500')).toBe('invalid');
    expect(parseCostInput('1.2.3')).toBe('invalid');
  });
});
