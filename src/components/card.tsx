import { StyleSheet, type ViewProps } from 'react-native';

import { ThemedView } from '@/components/themed-view';
import { Radius, type ThemeColor } from '@/constants/theme';

/** Contenedor de contenido sobre superficie elevada. */
export function Card({
  children,
  style,
  type = 'backgroundElement',
  ...rest
}: ViewProps & {
  type?: ThemeColor;
  children: React.ReactNode;
}) {
  return (
    <ThemedView type={type} style={[styles.card, style]} {...rest}>
      {children}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    padding: 16,
  },
});
