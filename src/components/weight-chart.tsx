import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { formatEventDate } from '@/lib/dates';
import { formatKg } from '@/lib/weight';
import type { Weight } from '@/types';

/**
 * Gráfica de línea mínima con react-native-svg: sin ejes, sin zoom, sin
 * librería de gráficas. Informativa: muestra la tendencia de las últimas
 * ~12 mediciones y los valores extremos con fecha.
 *
 * Recibe las mediciones ordenadas de la más reciente a la más antigua.
 */
export function WeightChart({ weights }: { weights: Weight[] }) {
  const colors = useTheme();
  const [width, setWidth] = useState(0);

  // De la más antigua a la más nueva para dibujar de izquierda a derecha.
  const series = [...weights].reverse().slice(-MAX_POINTS);

  const kgs = series.map((w) => w.kg);
  const min = Math.min(...kgs);
  const max = Math.max(...kgs);
  // Rango plano (dos mediciones iguales): se centra en lugar de dividir por 0.
  const span = max - min;
  const padding = span > 0 ? span * 0.2 : Math.max(min * 0.1, 0.5);

  const CHART_HEIGHT = 120;
  const yFor = (kg: number) => {
    const lo = min - padding;
    const hi = max + padding;
    return CHART_HEIGHT - ((kg - lo) / (hi - lo)) * CHART_HEIGHT;
  };

  const xFor = (index: number) => {
    if (series.length === 1) return width / 2;
    const step = (width - 2 * SIDE_PAD) / (series.length - 1);
    return SIDE_PAD + index * step;
  };

  const points = series.map((w, i) => `${xFor(i)},${yFor(w.kg)}`).join(' ');
  const first = series[0];
  const last = series[series.length - 1];

  return (
    <View
      style={styles.container}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={CHART_HEIGHT}>
          {span === 0 && (
            <Line
              x1={SIDE_PAD}
              y1={yFor(min)}
              x2={width - SIDE_PAD}
              y2={yFor(min)}
              stroke={colors.primary}
              strokeWidth={2}
            />
          )}
          {series.length > 1 && (
            <Polyline
              points={points}
              fill="none"
              stroke={colors.primary}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {series.map((w, i) => (
            <Circle
              key={w.id}
              cx={xFor(i)}
              cy={yFor(w.kg)}
              r={3.5}
              fill={i === series.length - 1 ? colors.accent : colors.primary}
            />
          ))}
        </Svg>
      )}
      {series.length > 1 && (
        <View style={styles.labels}>
          <ThemedText type="small" themeColor="textSecondary">
            {formatEventDate(first.measuredAt)} · {formatKg(first.kg)}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {formatEventDate(last.measuredAt)} · {formatKg(last.kg)}
          </ThemedText>
        </View>
      )}
    </View>
  );
}

const MAX_POINTS = 12;
const SIDE_PAD = 10;

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
});
