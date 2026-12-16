export const colors = {
  // Ground & Surfaces (Warm Swiss Alabaster)
  ground: '#F6F5F2',
  surface: '#FFFFFF',
  surfaceSubtle: '#EFECE6',
  surfacePressed: '#E8E4DC',

  // Hairline Borders
  border: '#E2DFD7',
  borderStrong: '#C8C3B6',

  // Brand (Deep Industrial Forest + Signal Amber)
  brand: '#1B4332',
  brandPressed: '#143326',
  brandMuted: '#2D6A4F',
  brandTint: '#E9F2ED',

  accent: '#D97706',
  accentTint: '#FEF3C7',
  accentBorder: '#FDE68A',

  // Typography Ink
  ink: '#14171A',
  inkSecondary: '#4F565E',
  inkMuted: '#828A92',
  inkOnBrand: '#F6F5F2',

  // Semantic
  danger: '#B91C1C',
  dangerTint: '#FEF2F2',
  dangerBorder: '#FECACA',
  success: '#15803D',
  successTint: '#ECFDF3',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;
