/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#FAF9F6',
        sand: '#F3F1EC',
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
      fontFamily: {
        sans: ['var(--font-jakarta-ext)', 'var(--font-jakarta)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-newsreader-ext)', 'var(--font-newsreader)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
