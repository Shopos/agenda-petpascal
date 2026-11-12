import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { datePart, formatCost, formatEventDate, relativeDayLabel, todayISO } from '@/lib/dates';
import { EVENT_KIND_META, type PetEvent } from '@/types';

/**
 * Fila de evento para la agenda y el historial.
 * - Pendiente: muestra urgencia (vencido en rojo, hoy en acento) y acción de "hecho".
 * - Hecho: atenuado, sin acciones.
 */
export function EventCard({
  event,
  petName,
  onOpen,
  onToggleDone,
}: {
  event: PetEvent;
  /** Nombre de la mascota, para vistas agregadas (Hoy). */
  petName?: string;
  onOpen: () => void;
  onToggleDone?: () => void;
}) {
  const colors = useTheme();
  const meta = EVENT_KIND_META[event.kind];
  const isDone = event.doneAt != null;
  const relative = isDone ? null : relativeDayLabel(event.startsAt);
  const cost = formatCost(event.costCents);

  // Color del chip de urgencia para eventos pendientes.
  let urgencyColor: ThemeColor | null = null;
  if (relative) {
    const dayDiff = differenceInDays(datePart(event.startsAt));
    if (dayDiff < 0) urgencyColor = 'danger';
    else if (dayDiff === 0) urgencyColor = 'accent';
  }

  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.backgroundElement, opacity: pressed ? 0.85 : 1 },
        isDone && { opacity: 0.55 },
      ]}>
      <ThemedView type="backgroundSelected" style={styles.iconWrap}>
        <ThemedText type="subtitle">{meta.emoji}</ThemedText>
      </ThemedView>

      <ThemedView style={styles.middle}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {event.title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {petName ? `${petName} · ` : ''}
          {meta.label}
          {cost ? ` · ${cost}` : ''}
        </ThemedText>
        <ThemedView style={styles.dateRow}>
          <ThemedText type="small" themeColor={urgencyColor ?? 'textSecondary'}>
            {formatEventDate(event.startsAt)}
          </ThemedText>
          {urgencyColor && relative && (
            <ThemedView
              type="background"
              style={[styles.urgencyChip, { borderColor: colors[urgencyColor] }]}>
              <ThemedText type="small" themeColor={urgencyColor}>
                {relative}
              </ThemedText>
            </ThemedView>
          )}
          {event.recurrence && !isDone && (
            <ThemedText type="small" themeColor="textSecondary">
              · se repite
            </ThemedText>
          )}
        </ThemedView>
      </ThemedView>

      {isDone ? (
        <Ionicons name="checkmark-circle" size={26} color={colors.success} />
      ) : (
        onToggleDone && (
          <Pressable
            onPress={onToggleDone}
            hitSlop={8}
            accessibilityLabel={`Marcar ${event.title} como hecho`}>
            <Ionicons name="checkmark-circle-outline" size={26} color={colors.primary} />
          </Pressable>
        )
      )}
    </Pressable>
  );
}

function differenceInDays(day: string): number {
  const ms = Date.parse(`${day}T00:00:00`) - Date.parse(`${todayISO()}T00:00:00`);
  return Number.isFinite(ms) ? Math.round(ms / 86_400_000) : 0;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radius.lg,
    padding: 12,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: {
    flex: 1,
    gap: 2,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  urgencyChip: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
});
