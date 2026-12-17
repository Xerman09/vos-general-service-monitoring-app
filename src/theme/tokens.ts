import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export type ThemeMode = 'dark' | 'light';

export interface ThemeColors {
  backdrop: string;
  ground: string;
  surface: string;
  surfaceElevated: string;
  surfaceInput: string;
  surfaceSubtle: string;
  surfacePressed: string;
  border: string;
  borderStrong: string;
  borderFocus: string;
  brand: string;
  brandElevated: string;
  brandPressed: string;
  brandMuted: string;
  brandTint: string;
  brandBorder: string;
  accent: string;
  accentTint: string;
  accentBorder: string;
  ink: string;
  inkSecondary: string;
  inkMuted: string;
  inkOnBrand: string;
  inkOnBrandMuted: string;
  danger: string;
  dangerSolid: string;
  dangerTint: string;
  dangerBorder: string;
  success: string;
  successTint: string;
  warning: string;
  warningTint: string;
}

export const darkColors: ThemeColors = {
  // Deep Midnight Navy — calm, low-glare layered surfaces
  backdrop: '#030912',
  ground: '#081426',
  surface: '#0F2038',
  surfaceElevated: '#152B4A',
  surfaceInput: '#0B192E',
  surfaceSubtle: '#132742',
  surfacePressed: '#1A3459',

  border: 'rgba(148, 179, 219, 0.10)',
  borderStrong: 'rgba(148, 179, 219, 0.20)',
  borderFocus: '#60A5FA',

  brand: '#0B1F3A',
  brandElevated: '#152C4C',
  brandPressed: '#1E40AF',
  brandMuted: '#3B82F6',
  brandTint: 'rgba(59, 130, 246, 0.14)',
  brandBorder: 'rgba(96, 165, 250, 0.24)',

  // Restrained Cobalt Blue primary accent (replaces noisy amber)
  accent: '#60A5FA',
  accentTint: 'rgba(59, 130, 246, 0.14)',
  accentBorder: 'rgba(96, 165, 250, 0.28)',

  ink: '#F8FAFC',
  inkSecondary: '#94A3B8',
  inkMuted: '#64748B',
  inkOnBrand: '#F8FAFC',
  inkOnBrandMuted: '#94A3B8',

  danger: '#F87171',
  dangerSolid: '#DC2626',
  dangerTint: 'rgba(220, 38, 38, 0.14)',
  dangerBorder: 'rgba(248, 113, 113, 0.24)',

  success: '#34D399',
  successTint: 'rgba(16, 185, 129, 0.14)',

  warning: '#FBBF24',
  warningTint: 'rgba(245, 158, 11, 0.14)',
};

export const lightColors: ThemeColors = {
  // Pure Neutral Light + Deep Executive Navy Ink & Cobalt Accent
  backdrop: '#E5EAF2',
  ground: '#F5F7FA',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F5F9',
  surfaceInput: '#F1F4F9',
  surfaceSubtle: '#ECEFF5',
  surfacePressed: '#E2E8F0',

  border: 'rgba(15, 23, 42, 0.07)',
  borderStrong: 'rgba(15, 23, 42, 0.14)',
  borderFocus: '#1E3A8A',

  brand: '#0B1F3A',
  brandElevated: '#132D52',
  brandPressed: '#071426',
  brandMuted: '#1D4ED8',
  brandTint: '#EFF6FF',
  brandBorder: '#BFDBFE',

  // Clean Executive Blue accent
  accent: '#1D4ED8',
  accentTint: '#EFF6FF',
  accentBorder: '#BFDBFE',

  ink: '#0F172A',
  inkSecondary: '#475569',
  inkMuted: '#8492A6',
  inkOnBrand: '#FFFFFF',
  inkOnBrandMuted: '#CBD5E1',

  danger: '#DC2626',
  dangerSolid: '#DC2626',
  dangerTint: '#FEF2F2',
  dangerBorder: '#FECACA',

  success: '#16A34A',
  successTint: '#F0FDF4',

  warning: '#D97706',
  warningTint: '#FFFBEB',
};

export function cardElevation(isDark: boolean): ViewStyle {
  if (isDark) {
    return {
      borderWidth: 1,
      borderColor: 'rgba(148, 179, 219, 0.09)',
    };
  }
  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 10,
    },
    android: {
      elevation: 2,
    },
    default: {
      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05), 0 6px 18px rgba(15, 23, 42, 0.04)',
    },
  })!;
}

export const colors = darkColors;

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
} as const;

export function textFont(
  weight: 'regular' | 'medium' | 'semibold' | 'bold' = 'regular'
): TextStyle {
  if (Platform.OS === 'web') {
    const map = { regular: '400', medium: '500', semibold: '600', bold: '700' } as const;
    return { fontFamily: 'Plus Jakarta Sans', fontWeight: map[weight] };
  }
  return { fontFamily: fonts[weight] };
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;
