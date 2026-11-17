import { describe, expect, it } from 'vitest';

import {
  expandMedicationTimes,
  formatMedicationPeriod,
  formatMedicationTimes,
  isMedicationActiveOnDay,
  normalizeMedicationTimes,
} from '../medication';

const MED = {
  id: 'm1',
  active: true,
  startsOn: '2026-11-10',
  endsOn: null,
  times: ['08:00', '20:00'],
};

describe('normalizeMedicationTimes', () => {
  it('ordena y quita repetidos', () => {
    expect(normalizeMedicationTimes(['20:00', '08:00', '08:00'])).toEqual(['08:00', '20:00']);
  });

  it('rechaza horas inválidas o fuera del límite', () => {
    expect(normalizeMedicationTimes(['24:00'])).toBeNull();
    expect(normalizeMedicationTimes([])).toBeNull();
    expect(normalizeMedicationTimes(['08:00', '09:00', '10:00', '11:00'])).toBeNull();
  });
});

describe('isMedicationActiveOnDay', () => {
  it('respeta inicio, fin y estado', () => {
    expect(isMedicationActiveOnDay(MED, '2026-11-10')).toBe(true);
    expect(isMedicationActiveOnDay(MED, '2026-11-09')).toBe(false);
    expect(isMedicationActiveOnDay({ ...MED, endsOn: '2026-11-15' }, '2026-11-16')).toBe(false);
    expect(isMedicationActiveOnDay({ ...MED, active: false }, '2026-11-10')).toBe(false);
  });
});

describe('expandMedicationTimes', () => {
  it('expande la ventana completa', () => {
    const result = expandMedicationTimes(MED, '2026-11-11', '2026-11-12');
    expect(result).toEqual([
      { medicationId: 'm1', scheduledAt: '2026-11-11T08:00' },
      { medicationId: 'm1', scheduledAt: '2026-11-11T20:00' },
      { medicationId: 'm1', scheduledAt: '2026-11-12T08:00' },
      { medicationId: 'm1', scheduledAt: '2026-11-12T20:00' },
    ]);
  });

  it('recorta por starts_on y ends_on', () => {
    // El fin es una fecha: ese día se incluyen todas sus horas.
    const result = expandMedicationTimes(
      { ...MED, startsOn: '2026-11-12', endsOn: '2026-11-12' },
      '2026-11-10',
      '2026-11-14',
    );
    expect(result).toEqual([
      { medicationId: 'm1', scheduledAt: '2026-11-12T08:00' },
      { medicationId: 'm1', scheduledAt: '2026-11-12T20:00' },
    ]);
    // Nada posterior al ends_on.
    const cut = expandMedicationTimes(
      { ...MED, endsOn: '2026-11-11' },
      '2026-11-10',
      '2026-11-12',
    );
    expect(cut.every((dose) => dose.scheduledAt < '2026-11-12')).toBe(true);
  });

  it('devuelve vacío si la pauta está pausada o la ventana es inválida', () => {
    expect(expandMedicationTimes({ ...MED, active: false }, '2026-11-10', '2026-11-12')).toEqual([]);
    expect(expandMedicationTimes(MED, '2026-11-12', '2026-11-10')).toEqual([]);
  });
});

describe('formatMedicationTimes', () => {
  it('una, dos y tres horas', () => {
    expect(formatMedicationTimes(['08:00'])).toBe('08:00');
    expect(formatMedicationTimes(['08:00', '20:00'])).toBe('08:00 y 20:00');
    expect(formatMedicationTimes(['08:00', '12:00', '20:00'])).toBe('08:00, 12:00 y 20:00');
  });
});

describe('formatMedicationPeriod', () => {
  it('muestra el rango o el inicio abierto', () => {
    expect(formatMedicationPeriod('2026-11-12', '2026-12-01')).toBe('12 nov – 1 dic');
    expect(formatMedicationPeriod('2026-11-12', null)).toBe('desde el 12 nov');
  });
});
