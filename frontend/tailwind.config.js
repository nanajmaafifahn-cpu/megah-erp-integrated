/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        navy: {
          950: '#0B1221',
          900: '#0F172A',
          800: '#1E293B',
          750: '#1E2942',
          700: '#1E3A5F',
        },
        gold: {
          champagne: '#F3D27A',
          border: '#E5C068',
          warm: '#C8922A',
          deep: '#B45309',
          dark: '#92400E',
        },
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(11, 18, 33, 0.05)',
        card: '0 2px 6px -1px rgba(11, 18, 33, 0.05), 0 1px 2px 0 rgba(11, 18, 33, 0.04)',
      },
    },
  },
  plugins: [],
};
