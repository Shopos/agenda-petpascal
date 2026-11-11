/**
 * Sistema de tema de la app. Identidad: verde bosque como color primario y
 * ámbar como acento, sobre neutros cálidos. Modo claro y oscuro equivalentes.
 *
 * Regla de uso:
 * - `primary` / `onPrimary`: acciones principales y navegación activa.
 * - `accent`: resaltados secundarios (contadores, estados destacados).
 * - `background` / `backgroundElement` / `backgroundSelected`: capas y superficies.
 * - `danger`: solo acciones destructivas.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#1D1C18',
    textSecondary: '#6E6C64',
    background: '#FAF9F5',
    backgroundElement: '#F0EEE6',
    backgroundSelected: '#E4E1D6',
    primary: '#2E6B45',
    onPrimary: '#FFFFFF',
    accent: '#C97E1C',
    danger: '#C03A2B',
    success: '#2E6B45',
  },
  dark: {
    text: '#F4F3EE',
    textSecondary: '#A9A8A0',
    background: '#141513',
    backgroundElement: '#212321',
    backgroundSelected: '#2D302D',
    primary: '#6FCB8E',
    onPrimary: '#0C2013',
    accent: '#E9AE5C',
    danger: '#F08474',
    success: '#6FCB8E',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
