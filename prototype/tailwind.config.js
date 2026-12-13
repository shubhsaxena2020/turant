/** @type {import('tailwindcss').Config} */
const sans = ['Figtree', '"Noto Sans Devanagari"', '"Nirmala UI"', 'system-ui', 'sans-serif'];
const serif = ['"EB Garamond"', '"Noto Serif Devanagari"', 'Georgia', 'serif'];

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#fbf6ef', ink: '#30231e', body: '#503e34', muted: '#705e53',
        hair: '#e8d9ca', line: '#e8d9ca', canvas: '#fffcf8', sand: '#f7e5d5',
        teal: { DEFAULT: '#b83d14', deep: '#37251d', wash: '#f7e5d5' },
        fathom: '#763715', ok: { DEFAULT: '#314c36', field: '#e1eddd' },
        amber: { DEFAULT: '#79460e', field: '#fff0cb' }, stop: '#943619',
        dawn: { 300: '#f7e5d5' }, chord: { 500: '#b83d14' },
      },
      fontFamily: { sans, display: serif, accent: serif, serif, mono: ['Jet', 'monospace'] },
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
