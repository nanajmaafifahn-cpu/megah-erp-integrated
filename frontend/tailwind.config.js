/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        sap: {
          navy: '#0F294A',
          blue: '#1D4ED8',
          sky: '#EFF6FF',
          gold: '#B45309',
          goldLight: '#FEF3C7',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(15, 41, 74, 0.05), 0 1px 3px 0 rgba(15, 41, 74, 0.04)',
      },
    },
  },
  plugins: [],
};
