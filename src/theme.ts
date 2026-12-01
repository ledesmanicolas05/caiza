export const colors = {
  // Neutrals: near-black canvas, cards step up in small increments.
  bg: '#09090B',
  card: '#131316',
  card2: '#1B1B20',
  dock: '#1E1E23',
  dockActive: '#2B2B32',
  border: 'rgba(255,255,255,0.06)',
  borderStrong: 'rgba(255,255,255,0.11)',
  text: '#FAFAFA',
  textDim: 'rgba(250,250,250,0.64)',
  textMute: 'rgba(250,250,250,0.52)', // lowest alpha that still passes WCAG AA (see theme.test.ts)
  // One brand accent (mint-emerald) + semantic colors, all at similar brightness.
  green: '#34D399',
  greenBright: '#4ADE80',
  greenSoft: 'rgba(52,211,153,0.13)',
  red: '#FB7185',
  redSoft: 'rgba(251,113,133,0.13)',
  amber: '#FBBF24',
  amberSoft: 'rgba(251,191,36,0.13)',
  blue: '#60A5FA',
  violet: '#A78BFA',
  overlay: 'rgba(0,0,0,0.65)',
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  squircle: 18,
  pill: 999,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const type = {
  hero: { fontSize: 42, fontWeight: '800' as const, letterSpacing: -1.6, color: colors.text, fontVariant: ['tabular-nums' as const] },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.5, color: colors.text },
  h2: { fontSize: 17, fontWeight: '600' as const, letterSpacing: -0.2, color: colors.text },
  body: { fontSize: 15, fontWeight: '500' as const, color: colors.text },
  small: { fontSize: 13, fontWeight: '500' as const, color: colors.textDim },
  tiny: { fontSize: 11, fontWeight: '600' as const, color: colors.textMute, letterSpacing: 0.6 },
};

/** Height reserved at the bottom of scrollable screens so content clears the floating dock. */
export const DOCK_SPACE = 120;
