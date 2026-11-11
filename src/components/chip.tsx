import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Selección excluyente (especie, sexo) o etiqueta de estado.
 * Reutilizable en la Fase 1 para los tipos de evento.
 */
export function Chip({
  label,
  active,
  onPress,
  variant = 'default',
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  /** `accent` pinta el chip activo con el color de acento. */
  variant?: 'default' | 'accent';
}) {
  const colors = useTheme();

  const activeColor: ThemeColor = variant === 'accent' ? 'accent' : 'primary';

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        active
          ? { backgroundColor: colors[activeColor], borderColor: colors[activeColor] }
          : { borderColor: colors.backgroundSelected },
      ]}>
      <ThemedText
        type="small"
        themeColor={active ? 'onPrimary' : 'textSecondary'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
