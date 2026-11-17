import { describe, expect, it } from 'vitest';

import {
  formatKg,
  formatKgDelta,
  isValidMeasuredAt,
  kgDelta,
  parseKgInput,
} from '../weight';

describe('parseKgInput', () => {
  it('acepta coma o punto y normaliza', () => {
    expect(parseKgInput('7,5')).toBe(7.5);
    expect(parseKgInput('7.5')).toBe(7.5);
    expect(parseKgInput(' 8 ')).toBe(8);
  });

  it('rechaza lo implausible o mal formado', () => {
    expect(parseKgInput('0')).toBeNull(); // bajo KG_MIN
    expect(parseKgInput('250')).toBeNull(); // sobre KG_MAX
    expect(parseKgInput('7,5,5')).toBeNull();
    expect(parseKgInput('abc')).toBeNull();
    expect(parseKgInput('')).toBeNull();
  });
});

describe('formatKg', () => {
  it('usa coma decimal y recorta ceros', () => {
    expect(formatKg(7.5)).toBe('7,5 kg');
    expect(formatKg(7)).toBe('7 kg');
    expect(formatKg(7.55)).toBe('7,55 kg');
    expect(formatKg(7.554)).toBe('7,55 kg');
  });
});

describe('kgDelta y formatKgDelta', () => {
  it('calcula la variación', () => {
    expect(kgDelta(7.8, 7.5)).toBe(0.3);
    expect(kgDelta(7.5, 7.8)).toBe(-0.3);
    expect(kgDelta(7.5, 7.5)).toBeNull();
  });

  it('formatea con signo y coma', () => {
    expect(formatKgDelta(0.3)).toBe('+0,3 kg');
    expect(formatKgDelta(-0.3)).toBe('−0,3 kg');
  });
});

describe('isValidMeasuredAt', () => {
  it('valida el calendario real', () => {
    expect(isValidMeasuredAt('2026-11-16')).toBe(true);
    expect(isValidMeasuredAt('2026-02-30')).toBe(false);
    expect(isValidMeasuredAt('16/11/2026')).toBe(false);
  });
});
