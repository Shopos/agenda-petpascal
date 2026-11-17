import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { getWeight, listWeightsForPet } from '@/db/weights';
import type { Weight } from '@/types';

/** Mediciones de una mascota, recargadas al volver el foco a la pantalla. */
export function usePetWeights(petId: string) {
  const [weights, setWeights] = useState<Weight[]>([]);

  const refresh = useCallback(() => {
    setWeights(listWeightsForPet(petId));
  }, [petId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return { weights, refresh };
}

export function useWeight(id: string): Weight | null {
  const [weight, setWeight] = useState<Weight | null>(null);

  useFocusEffect(
    useCallback(() => {
      setWeight(getWeight(id));
    }, [id]),
  );

  return weight;
}
