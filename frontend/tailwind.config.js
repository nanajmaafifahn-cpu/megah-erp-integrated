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
          canvas: '#F6F8FA',
          surface: '#FFFFFF',
          border: '#E2E8F0',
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
        xs: '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
        card: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.03)',
      },
    },
  },
  plugins: [],
};
