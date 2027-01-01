import localFont from 'next/font/local';

// Two fonts on the whole site: Rozha One for headings, Mukta for everything else. Both have
// Devanagari, so Hindi titles look right too. The files are in the repository (from the
// @fontsource packages, SIL Open Font License), so a build never depends on Google Fonts.
const rozha = localFont({
  src: './fonts/rozha-one-latin.woff2',
  weight: '400',
  variable: '--font-rozha',
  adjustFontFallback: 'Times New Roman',
});
const mukta = localFont({
  src: [
    { path: './fonts/mukta-latin-400.woff2', weight: '400' },
    { path: './fonts/mukta-latin-600.woff2', weight: '600' },
  ],
  variable: '--font-mukta',
});

// The rupee sign, accented letters and Devanagari, listed before the main fonts. Their ranges
// leave out the plain letters, or every page would download them.
const rozhaExt = localFont({
  src: './fonts/rozha-one-latin-ext.woff2',
  weight: '400',
  variable: '--font-rozha-ext',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+100-130, U+132-151, U+154-2BA, U+1E00-1EFF, U+20A0-20AB, U+20AD-20C0' }],
});
const rozhaHindi = localFont({
  src: './fonts/rozha-one-devanagari.woff2',
  weight: '400',
  variable: '--font-rozha-hindi',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+900-97F, U+1CD0-1CF9, U+200C-200D, U+25CC, U+A8E0-A8FF' }],
});
const muktaExt = localFont({
  src: [
    { path: './fonts/mukta-latin-ext-400.woff2', weight: '400' },
    { path: './fonts/mukta-latin-ext-600.woff2', weight: '600' },
  ],
  variable: '--font-mukta-ext',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+100-130, U+132-151, U+154-2BA, U+1E00-1EFF, U+20A0-20AB, U+20AD-20C0' }],
});
const muktaHindi = localFont({
  src: [
    { path: './fonts/mukta-devanagari-400.woff2', weight: '400' },
    { path: './fonts/mukta-devanagari-600.woff2', weight: '600' },
  ],
  variable: '--font-mukta-hindi',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+900-97F, U+1CD0-1CF9, U+200C-200D, U+25CC, U+A8E0-A8FF' }],
});

export const fontVariables = [rozha, mukta, rozhaExt, rozhaHindi, muktaExt, muktaHindi]
  .map((font) => font.variable)
  .join(' ');
