import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ButtonVariant = 'primary' | 'secondary' | 'danger';

const VARIANTS: Record<ButtonVariant, { bg?: ThemeColor; text: ThemeColor; bordered: boolean }> = {
  primary: { bg: 'primary', text: 'onPrimary', bordered: false },
  secondary: { text: 'text', bordered: true },
  danger: { text: 'danger', bordered: true },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  busy?: boolean;
}) {
  const colors = useTheme();
  const style = VARIANTS[variant];
  const contentColor = colors[style.text];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        style.bg ? { backgroundColor: colors[style.bg!] } : null,
        style.bordered ? { borderWidth: 1, borderColor: colors[style.text] } : null,
        { opacity: disabled || busy ? 0.6 : pressed ? 0.85 : 1 },
      ]}>
      {busy ? (
        <ActivityIndicator color={contentColor} />
      ) : (
        <ThemedText type="smallBold" themeColor={style.text}>
          {label}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: Radius.md,
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
