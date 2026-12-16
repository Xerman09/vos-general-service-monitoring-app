export const colors = {
  // Ground & Surfaces (Crisp Cool Platinum + Pure White)
  ground: '#F3F5F9',
  surface: '#FFFFFF',
  surfaceSubtle: '#E9EEF5',
  surfacePressed: '#DFE6F0',

  // Hairline Structural Borders
  border: '#DDE3EC',
  borderStrong: '#C2CCE0',

  // Executive Dark Blue Brand System
  brand: '#0B1F3A', // Deep Executive Navy (Primary)
  brandElevated: '#122B4F', // Elevated Navy surface
  brandPressed: '#071528', // Tactile pressed navy
  brandMuted: '#1E467A', // Mid Navy / secondary interactive
  brandTint: '#E8EFF8', // Subtle cool-blue tint
  brandBorder: '#1B3A63', // Hairline border on dark navy surfaces

  // Refined Signal Accent (Brushed Gold)
  accent: '#D99A26',
  accentTint: '#FEF7E6',
  accentBorder: '#F7DFA8',

  // Typography Ink
  ink: '#0F172A',
  inkSecondary: '#475569',
  inkMuted: '#7B8AA0',
  inkOnBrand: '#F8FAFC',
  inkOnBrandMuted: '#9FB3CE',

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
  xl: 18,
  pill: 999,
} as const;
