/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#FAF8F5',
        sand: '#F3F0EA',
        stoneBorder: '#E7E5E4',
        ink: '#1C1917',
        inkMuted: '#57534E',
        inkLight: '#78716C',
        terracotta: '#C84B31',
        terracottaHover: '#A93B24',
        petrol: '#1E4E5F',
      },
      fontFamily: {
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-newsreader)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
