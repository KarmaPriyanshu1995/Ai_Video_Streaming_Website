import type { Config } from 'tailwindcss';

const rgb = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

// The 8px grid. Only these gaps, paddings and margins exist, so "p-5" or "mt-3" does nothing.
const grid = {
  0: '0',
  px: '1px',
  2: '8px',
  4: '16px',
  6: '24px',
  8: '32px',
  12: '48px',
  16: '64px',
  24: '96px',
  32: '128px',
};

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    // The colours are set in globals.css: three, and the shades mixed from them.
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      ink: rgb('ink'),
      surface: rgb('surface'),
      accent: rgb('accent'),
      panel: rgb('panel'),
      raised: rgb('raised'),
      muted: rgb('muted'),
      soft: rgb('soft'),
      accentLit: rgb('accent-lit'),
      line: 'rgb(var(--surface) / 0.16)',
      black: '#000',
    },
    padding: grid,
    margin: { auto: 'auto', ...grid },
    gap: grid,
    space: grid,
    borderRadius: { none: '0', DEFAULT: '4px', full: '9999px' },
    fontFamily: {
      display: ['var(--font-rozha-ext)', 'var(--font-rozha-hindi)', 'var(--font-rozha)', 'Georgia', 'serif'],
      sans: ['var(--font-mukta-ext)', 'var(--font-mukta-hindi)', 'var(--font-mukta)', 'system-ui', 'sans-serif'],
    },
    fontSize: {
      label: ['14px', '20px'],
      ui: ['16px', '24px'],
      body: ['18px', '28px'],
      title: ['24px', '32px'],
      lead: ['clamp(20px, 2.2vw, 30px)', '1.4'],
      section: ['clamp(36px, 5vw, 64px)', '1.08'],
      hero: ['clamp(56px, 9vw, 124px)', '0.95'],
    },
    extend: {
      // The home page's scene has a picture for upright screens and one for the rest.
      screens: { tallview: { raw: '(max-aspect-ratio: 11/10)' }, wideview: { raw: '(min-aspect-ratio: 1101/1000)' } },
      transitionTimingFunction: { film: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
  plugins: [],
};

export default config;
