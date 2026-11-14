/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        gat: {
          50: '#f0f5fa',
          100: '#e1ecf5',
          200: '#c3d9eb',
          300: '#95bedc',
          400: '#5e9ec9',
          500: '#3882b3',
          600: '#276896',
          700: '#1c3966',
          800: '#142746',
          900: '#0c192e', // GAT Deep Institutional Blue
          950: '#070f1e',
        },
        gold: {
          50: '#fdfbeb',
          100: '#faf3c7',
          200: '#f7e78e',
          300: '#f3d44e',
          400: '#efbe22',
          500: '#d97706', // GAT Academic Gold
          600: '#b45309',
          700: '#8f3b0c',
          800: '#752f10',
          900: '#622810',
        },
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'monospace',
        ],
      },
      boxShadow: {
        subtle: '0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.04)',
        elevated: '0 10px 30px -10px rgba(15, 23, 42, 0.08), 0 0 1px 1px rgba(15, 23, 42, 0.04)',
        glass: '0 8px 32px 0 rgba(15, 23, 42, 0.06)',
        'glow-primary': '0 0 40px -10px rgba(28, 57, 102, 0.25)',
        'glow-gold': '0 0 35px -8px rgba(217, 119, 6, 0.25)',
      },
    },
  },
  plugins: [],
};
