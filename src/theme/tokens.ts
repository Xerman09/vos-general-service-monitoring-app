export const colors = {
  // Deep Midnight Navy Layered Surfaces (Full Dark Blue Luxury Theme)
  backdrop: '#040B16', // Outer studio backdrop on wide web screens
  ground: '#071426', // Primary app canvas (Deep Midnight Navy)
  surface: '#0E2038', // Elevated card surface (Slate Navy)
  surfaceElevated: '#132947', // Raised interactive surface / header / dock
  surfaceInput: '#09172B', // Recessed input well
  surfaceSubtle: '#112540', // Pill / chip surface
  surfacePressed: '#19355B', // Tactile pressed surface

  // Specular Hairline Borders (crisp, non-neon)
  border: 'rgba(148, 179, 219, 0.14)',
  borderStrong: 'rgba(148, 179, 219, 0.28)',
  borderFocus: '#3B82F6',

  // Brand Dark Blue & Royal Cobalt Accents
  brand: '#0B1F3A',
  brandElevated: '#132947',
  brandPressed: '#1D4ED8',
  brandMuted: '#2563EB', // Primary interactive Royal Cobalt
  brandTint: 'rgba(37, 99, 235, 0.16)',
  brandBorder: 'rgba(148, 179, 219, 0.16)',

  // Brushed Gold Precision Signal Accent
  accent: '#E5A93C',
  accentTint: 'rgba(229, 169, 60, 0.14)',
  accentBorder: 'rgba(229, 169, 60, 0.34)',

  // High-Contrast Typography Ink
  ink: '#F1F5F9', // Crisp Ice White
  inkSecondary: '#94A3B8', // Muted Slate Blue
  inkMuted: '#64748B', // Quiet Steel
  inkOnBrand: '#F8FAFC',
  inkOnBrandMuted: '#94A3B8',

  // Semantic
  danger: '#F87171',
  dangerSolid: '#DC2626',
  dangerTint: 'rgba(220, 38, 38, 0.16)',
  dangerBorder: 'rgba(248, 113, 113, 0.32)',
  success: '#34D399',
  successTint: 'rgba(16, 185, 129, 0.14)',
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
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;
