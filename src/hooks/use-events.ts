import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import {
  getEvent,
  listEventsForPet,
  listEventsOnDay,
  listOverdueEvents,
  listUpcomingEvents,
  nextEventsPerPet,
} from '@/db/events';
import { dayOffsetISO, todayISO } from '@/lib/dates';
import type { PetEvent } from '@/types';

/** Datos de la vista "Hoy": vencidos, hoy y próximos 7 días. */
export function useTodayEvents() {
  const [overdue, setOverdue] = useState<PetEvent[]>([]);
  const [today, setToday] = useState<PetEvent[]>([]);
  const [upcoming, setUpcoming] = useState<PetEvent[]>([]);

  const refresh = useCallback(() => {
    const now = todayISO();
    setOverdue(listOverdueEvents(now));
    setToday(listEventsOnDay(now));
    setUpcoming(listUpcomingEvents(dayOffsetISO(1), dayOffsetISO(7)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return { overdue, today, upcoming, refresh };
}

/** Próximo evento pendiente de cada mascota, para la lista de mascotas. */
export function useNextEvents(): Record<string, PetEvent> {
  const [next, setNext] = useState<Record<string, PetEvent>>({});

  useFocusEffect(
    useCallback(() => {
      setNext(nextEventsPerPet());
    }, []),
  );

  return next;
}

/** Historial completo de una mascota. */
export function usePetEvents(petId: string) {
  const [events, setEvents] = useState<PetEvent[]>([]);

  const refresh = useCallback(() => {
    setEvents(listEventsForPet(petId));
  }, [petId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return { events, refresh };
}

export function useEvent(id: string): PetEvent | null {
  const [event, setEvent] = useState<PetEvent | null>(null);

  useFocusEffect(
    useCallback(() => {
      setEvent(getEvent(id));
    }, [id]),
  );

  return event;
}
