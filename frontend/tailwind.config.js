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
        calm: {
          canvas: '#F2EFE9',
          surface: '#FDFCFA',
          border: '#DFDBD2',
          sidebar: '#14292C',
          teal: '#0F766E',
          tealHover: '#115E59',
          tealSoft: '#F0FDFA',
          amber: '#B45309',
          amberSoft: '#FFFBEB',
          amberBorder: '#FDE68A',
          text: '#1E293B',
          muted: '#64748B',
        },
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(20, 41, 44, 0.05)',
        card: '0 2px 6px -1px rgba(20, 41, 44, 0.05), 0 1px 2px 0 rgba(20, 41, 44, 0.04)',
      },
    },
  },
  plugins: [],
};
