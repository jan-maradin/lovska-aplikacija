/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // žetoni iz demo/index.html
        ozadje: '#f4f1ea',
        plosca: '#ffffff',
        besedilo: '#1d2320',
        sivo: '#5d6661',
        rob: '#d9d4c8',
        jaz: '#d6302b',
        levo: '#1f6fd1',
        desno: '#7b3fc4',
        pot: '#0a84ff',
        gonjaci: '#ff6b1a',
        zbir: '#1d7a3e',
        gozd: {
          50: '#f1f6f2',
          100: '#dcebe0',
          200: '#b9d6c1',
          300: '#8bb998',
          400: '#5e9a6f',
          500: '#3d7e51',
          600: '#1d7a3e',
          700: '#1a5f33',
          800: '#174b2b',
          900: '#123a22',
        },
        pesek: {
          50: '#faf8f3',
          100: '#f4f1ea',
          200: '#e9e4d8',
          300: '#d9d4c8',
          400: '#b9b2a2',
          500: '#8f887a',
        },
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        senca: '0 4px 18px rgba(0,0,0,.18)',
        plosca: '0 -4px 22px rgba(0,0,0,.22)',
        kartica: '0 1px 2px rgba(29,35,32,.06), 0 1px 1px rgba(29,35,32,.04)',
      },
      borderRadius: { xl2: '18px' },
      keyframes: {
        utrip: { from: { transform: 'scale(.8)', opacity: '.9' }, to: { transform: 'scale(1.6)', opacity: '0' } },
        vstop: { from: { transform: 'translateY(8px)', opacity: '0' }, to: { transform: 'none', opacity: '1' } },
        gor: { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        prelivanje: { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      animation: {
        utrip: 'utrip 1.8s ease-out infinite',
        vstop: 'vstop .18s ease-out',
        gor: 'gor .22s cubic-bezier(.2,.8,.2,1)',
        prelivanje: 'prelivanje .15s ease-out',
      },
    },
  },
  plugins: [],
}
