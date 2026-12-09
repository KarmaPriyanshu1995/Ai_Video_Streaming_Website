export const colors = {
  alabaster: '#FAF8F5',
  surface: '#FFFFFF',
  sand: '#F3F0EA',
  border: '#E7E5E4',
  ink: '#1C1917',
  inkMuted: '#57534E',
  inkLight: '#78716C',
  terracotta: '#C84B31',
  petrol: '#1E4E5F',
  successBg: '#DCFCE7',
  successText: '#15803D',
  warningBg: '#FEF3C7',
  warningText: '#B45309',
  dangerBg: '#FEE2E2',
  dangerText: '#B91C1C',
};

export const typography = {
  display: { fontSize: 26, fontWeight: '700' as const, color: colors.ink, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '700' as const, color: colors.ink, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: '600' as const, color: colors.ink },
  body: { fontSize: 14, fontWeight: '400' as const, color: colors.inkMuted, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '500' as const, color: colors.inkLight },
};
