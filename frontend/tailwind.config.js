/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: { DEFAULT: '#14442F', 700: '#1D5A40', 100: '#DCEBE2', 50: '#EEF5F0' },
        marigold: { DEFAULT: '#F2B134', 700: '#C98A0B', 100: '#FCEFD0' },
        paper: '#F5F7F3',
        ink: { DEFAULT: '#16201B', 500: '#53615A', 300: '#A9B4AD' },
        chili: '#B4361E',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['Figtree', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
