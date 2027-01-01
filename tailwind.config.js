/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        lilac: {
          50: '#FAF7FF',
          100: '#F3EDFF',
          200: '#E6DAFF',
          300: '#D4BFFF',
          400: '#BA98FF',
          500: '#9B6DF5',
          600: '#824CE0',
          700: '#6C39C2',
          800: '#582F9B',
          900: '#47287A',
        },
        lavender: {
          50: '#F8F6FC',
          100: '#F0EBF8',
          200: '#E2D8F2',
          300: '#CCBCE6',
          400: '#B098D6',
          500: '#9174C2',
          600: '#7657A8',
        },
        blush: {
          50: '#FFF5F8',
          100: '#FFE8F0',
          200: '#FFD1E1',
          300: '#FFADC9',
          400: '#FA80AB',
          500: '#EB5C90',
          600: '#D13F74',
        },
        plum: {
          700: '#433554',
          800: '#312440',
          900: '#22172E',
        },
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(130, 76, 224, 0.08), 0 2px 6px -1px rgba(130, 76, 224, 0.04)',
        card: '0 8px 30px -6px rgba(108, 57, 194, 0.09)',
        glow: '0 0 0 3px rgba(155, 109, 245, 0.22)',
      },
      borderRadius: {
        xl2: '1.25rem',
        xl3: '1.5rem',
      },
    },
  },
  plugins: [],
};
