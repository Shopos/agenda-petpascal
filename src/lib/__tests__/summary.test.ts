import { describe, expect, it } from 'vitest';

import { buildDailySummary } from '../summary';
import type { Pet, PetEvent } from '@/types';

const PET_ROCIO: Pet = {
  id: 'p1',
  name: 'Rocío',
  species: 'perro',
  breed: null,
  birthdate: null,
  sex: null,
  photoUri: null,
  notes: null,
};

const PET_MICHI: Pet = { ...PET_ROCIO, id: 'p2', name: 'Michi', species: 'gato' };

function event(partial: Partial<PetEvent> & { id: string; petId: string }): PetEvent {
  return {
    kind: 'vet',
    title: 'Cita veterinaria',
    startsAt: '2026-11-16T09:30',
    recurrence: null,
    notes: null,
    cost: null,
    doneAt: null,
    ...partial,
  };
}

describe('buildDailySummary', () => {
  it('devuelve null si no hay nada hoy', () => {
    expect(buildDailySummary('2026-11-16', [PET_ROCIO], [], [])).toBeNull();
  });

  it('una mascota: título con su nombre y pendientes en una línea', () => {
    const result = buildDailySummary(
      '2026-11-16',
      [PET_ROCIO],
      [event({ id: 'e1', petId: 'p1', title: 'Cita veterinaria', startsAt: '2026-11-16T09:30' })],
      [
        {
          id: 'm1',
          petId: 'p1',
          name: 'Amoxicilina',
          dose: '1 comprimido',
          startsOn: '2026-11-10',
          endsOn: null,
          times: ['08:00', '20:00'],
          notes: null,
          active: true,
        },
      ],
    );
    expect(result).toEqual({
      title: 'Hoy · Rocío',
      body: 'Cita veterinaria 09:30 · Amoxicilina 08:00 y 20:00',
    });
  });

  it('dos o más mascotas: una línea por mascota y título con el conteo', () => {
    const result = buildDailySummary(
      '2026-11-16',
      [PET_ROCIO, PET_MICHI],
      [
        event({ id: 'e1', petId: 'p1', title: 'Cita veterinaria', startsAt: '2026-11-16T09:30' }),
        event({ id: 'e2', petId: 'p2', kind: 'vaccine', title: 'Vacuna', startsAt: '2026-11-16' }),
      ],
      [
        {
          id: 'm1',
          petId: 'p2',
          name: 'Amoxicilina',
          dose: '0,5 ml',
          startsOn: '2026-11-10',
          endsOn: null,
          times: ['08:00'],
          notes: null,
          active: true,
        },
      ],
    );
    expect(result?.title).toBe('Hoy · 2 mascotas con pendientes');
    expect(result?.body).toContain('Rocío: Cita veterinaria 09:30');
    expect(result?.body).toContain('Michi: Vacuna · Amoxicilina 08:00');
  });

  it('añade el cierre semanal cuando hay eventos posteriores', () => {
    const result = buildDailySummary(
      '2026-11-16',
      [PET_ROCIO],
      [event({ id: 'e1', petId: 'p1', title: 'Desparasitación', startsAt: '2026-11-16' })],
      [],
      3,
    );
    expect(result?.body).toBe('Desparasitación\nTienes 3 eventos más durante la semana');
  });

  it('cierra en singular con un solo evento semanal', () => {
    const result = buildDailySummary(
      '2026-11-16',
      [PET_ROCIO],
      [event({ id: 'e1', petId: 'p1', title: 'Tarea', startsAt: '2026-11-16' })],
      [],
      1,
    );
    expect(result?.body).toContain('Tienes 1 evento más durante la semana');
  });

  it('ignora mascotas que ya no existen', () => {
    expect(
      buildDailySummary('2026-11-16', [PET_ROCIO], [event({ id: 'e1', petId: 'perdido' })], []),
    ).toBeNull();
  });
});
