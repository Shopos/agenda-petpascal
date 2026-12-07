import { describe, expect, it } from 'vitest';

import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  backupFileName,
  parseBackupJson,
  validateBackup,
  type BackupFile,
} from '../backup';

const LATEST = 3;

function backup(): BackupFile {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: LATEST,
    appVersion: '1.0.0',
    exportedAt: '2026-12-07T12:00:00.000Z',
    data: {
      pets: [
        {
          id: 'p1',
          name: 'Rocío',
          species: 'perro',
          breed: null,
          birthdate: '2020-01-01',
          sex: 'H',
          notes: null,
        },
      ],
      events: [
        {
          id: 'e1',
          petId: 'p1',
          kind: 'vet',
          title: 'Control',
          startsAt: '2026-12-08T10:00',
          recurrence: null,
          notes: null,
          cost: 1500,
          doneAt: null,
        },
      ],
      weights: [
        { id: 'w1', petId: 'p1', measuredAt: '2026-12-01', kg: 7.5, note: null },
      ],
      medications: [
        {
          id: 'm1',
          petId: 'p1',
          name: 'Antibiótico',
          dose: '1 comprimido',
          startsOn: '2026-12-01',
          endsOn: null,
          times: ['08:00', '20:00'],
          notes: null,
          active: true,
        },
      ],
      settings: [{ key: 'summary_enabled', value: '1' }],
    },
  };
}

describe('validateBackup', () => {
  it('acepta una copia completa', () => {
    const result = validateBackup(backup(), LATEST);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.backup.data.pets).toHaveLength(1);
      expect(result.backup.data.medications[0].times).toEqual(['08:00', '20:00']);
    }
  });

  it('acepta una copia sin datos', () => {
    const empty = backup();
    empty.data = {
      pets: [],
      events: [],
      weights: [],
      medications: [],
      settings: [],
    };
    expect(validateBackup(empty, LATEST).ok).toBe(true);
  });

  it('rechaza un formato ajeno', () => {
    const value = { ...backup(), format: 'otra-app' };
    const result = validateBackup(value, LATEST);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('Agenda PET');
  });

  it('rechaza una copia de esquema más nuevo', () => {
    const value = { ...backup(), schemaVersion: LATEST + 1 };
    const result = validateBackup(value, LATEST);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('más nuevo');
  });

  it('rechaza mascotas repetidas', () => {
    const value = backup();
    value.data.pets.push({ ...value.data.pets[0] });
    const result = validateBackup(value, LATEST);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('repetida');
  });

  it('rechaza eventos que apuntan a una mascota ausente', () => {
    const value = backup();
    value.data.events[0].petId = 'fantasma';
    const result = validateBackup(value, LATEST);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('no está en la copia');
  });

  it('rechaza especies y tipos desconocidos', () => {
    const value = backup();
    // Simula un JSON manipulado a mano.
    (value.data.pets[0] as { species: string }).species = 'dragon';
    const result = validateBackup(value, LATEST);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('especie');
  });

  it('rechaza horas de medicación mal formadas', () => {
    const value = backup();
    value.data.medications[0].times = ['25:00'];
    const result = validateBackup(value, LATEST);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('HH:MM');
  });

  it('rechaza ajustes duplicados y valores no textuales', () => {
    const duplicated = backup();
    duplicated.data.settings.push({ ...duplicated.data.settings[0] });
    expect(validateBackup(duplicated, LATEST).ok).toBe(false);

    const nonText = backup();
    (nonText.data.settings[0] as { value: unknown }).value = 1;
    expect(validateBackup(nonText, LATEST).ok).toBe(false);
  });

  it('rechaza costos negativos o decimales', () => {
    const value = backup();
    value.data.events[0].cost = -1;
    expect(validateBackup(value, LATEST).ok).toBe(false);

    value.data.events[0].cost = 1.5;
    expect(validateBackup(value, LATEST).ok).toBe(false);
  });
});

describe('parseBackupJson', () => {
  it('rechaza texto que no es JSON', () => {
    const result = parseBackupJson('no soy json', LATEST);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('JSON');
  });

  it('acepta el JSON serializado por la app', () => {
    const result = parseBackupJson(JSON.stringify(backup()), LATEST);
    expect(result.ok).toBe(true);
  });
});

describe('backupFileName', () => {
  it('usa la fecha UTC con extensión .json', () => {
    expect(backupFileName(new Date('2026-12-07T23:30:00.000Z'))).toBe(
      'agenda-pet-2026-12-07.json',
    );
  });
});
