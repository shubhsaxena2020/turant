/** @type {import('tailwindcss').Config} */
const sans = ['Archivo', '"Noto Sans Devanagari"', '"Nirmala UI"', 'system-ui', 'sans-serif'];
const serif = ['Garamond', '"Noto Serif Devanagari"', 'Georgia', 'serif'];

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#fbfaf6', ink: '#173337', body: '#334e50', muted: '#526966',
        hair: '#c7d5ce', line: '#c7d5ce', canvas: '#f0f4ee', sand: '#f4f1e8',
        teal: { DEFAULT: '#075e5b', deep: '#104e50', wash: '#e8f2eb' },
        fathom: '#104e50', ok: { DEFAULT: '#226344', field: '#e6f2e9' },
        amber: { DEFAULT: '#79460e', field: '#fff0cb' }, stop: '#943619',
        dawn: { 300: '#e8f2eb' }, chord: { 500: '#075e5b' },
      },
      fontFamily: { sans, display: sans, accent: serif, serif, mono: ['Jet', 'monospace'] },
      fontSize: {
        hero: ['2.6rem', { lineHeight: '1.13', fontWeight: '700' }],
        display: ['2rem', { lineHeight: '1.14', fontWeight: '730', letterSpacing: '-.035em' }],
        title: ['1.3rem', { lineHeight: '1.35', fontWeight: '680' }],
        lg: ['1.125rem', { lineHeight: '1.5' }], base: ['1rem', { lineHeight: '1.55' }],
        label: ['1rem', { lineHeight: '1.5', fontWeight: '550' }],
      },
    },
  },
  plugins: [],
};
