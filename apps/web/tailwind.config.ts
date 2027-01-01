/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#FAFAFA',
        sand: '#F1F1F3',
        stoneBorder: 'rgba(17, 18, 21, 0.08)',
        borderStrong: 'rgba(17, 18, 21, 0.16)',
        ink: '#111215',
        inkMuted: '#52525B',
        inkLight: '#71717A',
        terracotta: '#E04F33',
        terracottaHover: '#C84026',
        terracottaSoft: '#FDECE8',
        petrol: '#0F766E',
        petrolSoft: '#CCFBF1',
        amberReward: '#D97706',
        amberSoft: '#FEF3C7',
      },
      borderRadius: { '2xl': '24px', '3xl': '28px' },
      // Every transition runs on the site's spring and lets a press shrink the thing pressed.
      transitionTimingFunction: { DEFAULT: 'var(--spring)' },
      transitionDuration: { DEFAULT: '400ms' },
      transitionProperty: {
        colors: 'color, background-color, border-color, text-decoration-color, fill, stroke, scale',
      },
      fontFamily: {
        sans: ['var(--font-jakarta-ext)', 'var(--font-jakarta)', 'system-ui', 'sans-serif'],
        // Headings use the same typeface as the text. The class name is from the earlier look.
        serif: ['var(--font-jakarta-ext)', 'var(--font-jakarta)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
