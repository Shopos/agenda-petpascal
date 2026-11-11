import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { getPet, listPets } from '@/db/pets';
import type { Pet } from '@/types';

/**
 * Recarga la lista cada vez que la pantalla recupera el foco.
 * Es la fuente de verdad tras cada alta/edición/borrado.
 */
export function usePets(): Pet[] {
  const [pets, setPets] = useState<Pet[]>([]);

  useFocusEffect(
    useCallback(() => {
      setPets(listPets());
    }, []),
  );

  return pets;
}

export function usePet(id: string): Pet | null {
  const [pet, setPet] = useState<Pet | null>(null);

  useFocusEffect(
    useCallback(() => {
      setPet(getPet(id));
    }, [id]),
  );

  return pet;
}
