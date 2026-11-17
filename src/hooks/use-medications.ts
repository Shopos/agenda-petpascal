import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import {
  getMedication,
  listActiveMedications,
  listMedicationsForPet,
} from '@/db/medications';
import type { Medication } from '@/types';

/** Pautas de una mascota (activas primero), recargadas al recuperar el foco. */
export function usePetMedications(petId: string) {
  const [medications, setMedications] = useState<Medication[]>([]);

  const refresh = useCallback(() => {
    setMedications(listMedicationsForPet(petId));
  }, [petId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return { medications, refresh };
}

/** Pautas activas de todas las mascotas, para la vista «Hoy». */
export function useActiveMedications(): Medication[] {
  const [medications, setMedications] = useState<Medication[]>([]);

  useFocusEffect(
    useCallback(() => {
      setMedications(listActiveMedications());
    }, []),
  );

  return medications;
}

export function useMedication(id: string): Medication | null {
  const [medication, setMedication] = useState<Medication | null>(null);

  useFocusEffect(
    useCallback(() => {
      setMedication(getMedication(id));
    }, [id]),
  );

  return medication;
}
