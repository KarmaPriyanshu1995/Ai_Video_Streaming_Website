/** @type {import('tailwindcss').Config} */
// The rules behind these values are in DESIGN.md at the top of the repository.
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#F6F6F7',
        sand: '#EDEDEF',
        stoneBorder: 'rgba(17, 18, 21, 0.12)',
        borderStrong: 'rgba(17, 18, 21, 0.28)',
        ink: '#111215',
        inkMuted: '#4A4A52',
        inkLight: '#63636B',
        accent: '#C4361B',
        accentHover: '#A52B14',
        accentSoft: '#FBEBE7',
        danger: '#B42318',
        dangerSoft: '#FDF0EF',
      },
      borderRadius: {
        sm: '2px',
        DEFAULT: '3px',
        md: '4px',
        lg: '6px',
        xl: '6px',
        '2xl': '8px',
        '3xl': '12px',
      },
      // Anek looks smaller than most typefaces at the same size, so every step is a little larger.
      fontSize: {
        xs: ['13px', '18px'],
        sm: ['15px', '22px'],
        base: ['17px', '26px'],
        lg: ['19px', '28px'],
        xl: ['22px', '28px'],
        '2xl': ['28px', '32px'],
        '3xl': ['36px', '38px'],
        '4xl': ['48px', '48px'],
        '5xl': ['64px', '60px'],
      },
      // Every transition runs on the site's spring and lets a press shrink the thing pressed.
      transitionTimingFunction: { DEFAULT: 'var(--spring)' },
      transitionDuration: { DEFAULT: '400ms' },
      transitionProperty: {
        colors: 'color, background-color, border-color, text-decoration-color, fill, stroke, scale',
      },
      fontFamily: {
        sans: ['var(--font-anek-ext)', 'var(--font-anek)', 'system-ui', 'sans-serif'],
        display: [
          ['var(--font-anek-ext)', 'var(--font-anek)', 'var(--font-anek-hindi)', 'system-ui', 'sans-serif'],
          { fontVariationSettings: '"wdth" 82' },
        ],
        script: ['var(--font-courier)', 'Courier New', 'monospace'],
      },
    },
  },
  plugins: [],
};
