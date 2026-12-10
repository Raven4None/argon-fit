export const COLORS = {
  bgPrimary: '#020617',
  bgSurface: '#0F172A',
  bgElevated: '#1E293B',
  border: '#1E293B',
  borderStrong: '#334155',

  // Contraste WCAG AA verificado >= 4.5:1 sobre #0F172A y #020617
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  textOnAccent: '#020617',

  primary: '#10B981',
  primarySoft: 'rgba(16, 185, 129, 0.15)',
  info: '#38BDF8',
  infoSoft: 'rgba(56, 189, 248, 0.15)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.15)',
  energy: '#FB923C',
  energySoft: 'rgba(249, 115, 22, 0.15)',
  danger: '#EF4444',
  dangerSoft: 'rgba(239, 68, 68, 0.15)',
  purple: '#A855F7',
  indigo: '#818CF8',

  // Macros (Nutrición)
  macroProtein: '#38BDF8',
  macroCarbs: '#10B981',
  macroFat: '#F59E0B',
} as const;

export const HIT_SLOP = {
  top: 10,
  bottom: 10,
  left: 10,
  right: 10,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;
