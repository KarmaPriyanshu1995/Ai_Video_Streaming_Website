import localFont from 'next/font/local';

// The font files are in the repository (Anek and Courier Prime, both SIL Open Font License), so
// a build never depends on Google Fonts answering. Anek is one family drawn for Latin and for
// Devanagari, with a width axis: headings use it squeezed, text uses it at its normal width.
const anek = localFont({
  src: './fonts/anek-latin.woff2',
  weight: '400 700',
  variable: '--font-anek',
  declarations: [{ prop: 'font-stretch', value: '80% 100%' }],
});

// The rupee sign and accented letters, listed before the main font. The space is left out of
// the ranges, or every page would download these.
const anekExt = localFont({
  src: './fonts/anek-latin-ext.woff2',
  weight: '400 700',
  variable: '--font-anek-ext',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-stretch', value: '80% 100%' },
    { prop: 'unicode-range', value: 'U+100-130, U+132-148, U+14A-151, U+154-17E, U+18F, U+192, U+1A0-1A1, U+1AF-1B0, U+1C4-1CC, U+1E6-1E7, U+1EA-1EB, U+1FA-21B, U+22A-22D, U+230-233, U+237, U+259, U+2C7, U+2DD, U+300-301, U+303-304, U+308-309, U+323, U+1E08-1E09, U+1E0C-1E0F, U+1E14-1E17, U+1E1C-1E1D, U+1E20-1E21, U+1E24-1E25, U+1E2A-1E2B, U+1E2E-1E2F, U+1E36-1E37, U+1E3A-1E3B, U+1E42-1E49, U+1E4C-1E53, U+1E5A-1E5B, U+1E5E-1E69, U+1E6C-1E6F, U+1E78-1E7B, U+1E80-1E85, U+1E8E-1E8F, U+1E92-1E93, U+1E97, U+1E9E, U+1EF2-1EF9, U+2020, U+20A1, U+20A3-20A4, U+20A6-20AB, U+20AD-20AE, U+20B1-20B5, U+20B8-20BA, U+20BC-20BF, U+2113' },
  ],
});

/** Hindi in headings. One weight and width only: the whole family is 428 KB. */
const anekHindi = localFont({
  src: './fonts/anek-devanagari.woff2',
  variable: '--font-anek-hindi',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+900-97F, U+1CD0-1CF9, U+200C-200D, U+25CC, U+A830-A839, U+A8E0-A8FF' }],
});

/** The look of a typed film script. Only for prompt text. */
const courier = localFont({
  src: './fonts/courier-prime.woff2',
  variable: '--font-courier',
  preload: false,
});

export const fontVariables = [anek, anekExt, anekHindi, courier].map((font) => font.variable).join(' ');
