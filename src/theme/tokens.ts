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
}

export const darkColors: ThemeColors = {
  // Deep Midnight Navy Layered Surfaces
  backdrop: '#040B16',
  ground: '#071426',
  surface: '#0E2038',
  surfaceElevated: '#132947',
  surfaceInput: '#09172B',
  surfaceSubtle: '#112540',
  surfacePressed: '#19355B',

  border: 'rgba(148, 179, 219, 0.14)',
  borderStrong: 'rgba(148, 179, 219, 0.28)',
  borderFocus: '#3B82F6',

  brand: '#0B1F3A',
  brandElevated: '#132947',
  brandPressed: '#1D4ED8',
  brandMuted: '#2563EB',
  brandTint: 'rgba(37, 99, 235, 0.16)',
  brandBorder: 'rgba(148, 179, 219, 0.16)',

  accent: '#E5A93C',
  accentTint: 'rgba(229, 169, 60, 0.14)',
  accentBorder: 'rgba(229, 169, 60, 0.34)',

  ink: '#F1F5F9',
  inkSecondary: '#94A3B8',
  inkMuted: '#64748B',
  inkOnBrand: '#F8FAFC',
  inkOnBrandMuted: '#94A3B8',

  danger: '#F87171',
  dangerSolid: '#DC2626',
  dangerTint: 'rgba(220, 38, 38, 0.16)',
  dangerBorder: 'rgba(248, 113, 113, 0.32)',
  success: '#34D399',
  successTint: 'rgba(16, 185, 129, 0.14)',
};

export const lightColors: ThemeColors = {
  // Crisp Architectural Platinum + Executive Navy Accents
  backdrop: '#E2E8F0',
  ground: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceElevated: '#EDF2F8',
  surfaceInput: '#F8FAFC',
  surfaceSubtle: '#E8EEF6',
  surfacePressed: '#DCE5F1',

  border: '#DCE3EE',
  borderStrong: '#B8C5D9',
  borderFocus: '#0B1F3A',

  brand: '#0B1F3A',
  brandElevated: '#132947',
  brandPressed: '#071426',
  brandMuted: '#1D4ED8',
  brandTint: '#E8F0FE',
  brandBorder: '#1E3A5F',

  accent: '#B45309',
  accentTint: '#FEF3C7',
  accentBorder: '#FCD34D',

  ink: '#0B1F3A',
  inkSecondary: '#475569',
  inkMuted: '#64748B',
  inkOnBrand: '#F8FAFC',
  inkOnBrandMuted: '#CBD5E1',

  danger: '#B91C1C',
  dangerSolid: '#DC2626',
  dangerTint: '#FEF2F2',
  dangerBorder: '#FECACA',
  success: '#15803D',
  successTint: '#ECFDF3',
};

// Default export kept for static fallbacks
export const colors = darkColors;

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
