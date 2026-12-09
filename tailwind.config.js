/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // All colors are CSS variables so a dark theme can be added later
        // with a `[data-theme='dark']` override — no component changes needed.
        ink: 'rgb(var(--bg) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        'surface-2': 'rgb(var(--surface-2) / <alpha-value>)',
        field: 'rgb(var(--field) / <alpha-value>)',
        'field-line': 'rgb(var(--field-line) / <alpha-value>)',
        cream: 'rgb(var(--text) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        amber: 'rgb(var(--amber) / <alpha-value>)',
        'amber-hover': 'rgb(var(--amber-hover) / <alpha-value>)',
        sage: 'rgb(var(--sage) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        rust: 'rgb(var(--rust) / <alpha-value>)',
        teal: 'rgb(var(--teal) / <alpha-value>)',
        gold: 'rgb(var(--gold) / <alpha-value>)',
        scrim: 'rgb(var(--scrim) / <alpha-value>)'
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        lamp: '0 0 0 1px rgb(var(--amber) / 0.45), 0 8px 26px -12px rgb(var(--amber) / 0.45)',
        paper: '0 2px 10px rgb(var(--shadow) / 0.08), 0 1px 2px rgb(var(--shadow) / 0.06)'
      },
      keyframes: {
        tick: {
          '0%': { transform: 'scale(0.6) rotate(-14deg)', opacity: '0' },
          '60%': { transform: 'scale(1.12) rotate(3deg)', opacity: '1' },
          '100%': { transform: 'scale(1) rotate(0)', opacity: '1' }
        },
        rise: {
          '0%': { transform: 'translateY(6px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' }
        },
        glow: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '0.9' }
        }
      },
      animation: {
        tick: 'tick 320ms cubic-bezier(.2,.9,.3,1.2) both',
        rise: 'rise 240ms ease-out both',
        glow: 'glow 5s ease-in-out infinite'
      }
    }
  },
  plugins: []
}
