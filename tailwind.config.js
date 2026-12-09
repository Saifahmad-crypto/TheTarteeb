/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // All colors are CSS variables so a dark theme can be added later
        // with a `[data-theme='dark']` override — no component changes needed.
        page: 'rgb(var(--bg) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        'surface-2': 'rgb(var(--surface-2) / <alpha-value>)',
        field: 'rgb(var(--field) / <alpha-value>)',
        'field-line': 'rgb(var(--field-line) / <alpha-value>)',
        ink: 'rgb(var(--text) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        accent: 'rgb(var(--accent) / <alpha-value>)',
        'accent-hover': 'rgb(var(--accent-hover) / <alpha-value>)',
        'accent-soft': 'rgb(var(--accent-soft) / <alpha-value>)',
        success: 'rgb(var(--success) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        danger: 'rgb(var(--danger) / <alpha-value>)',
        scrim: 'rgb(var(--scrim) / <alpha-value>)'
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        paper: '0 1px 2px rgba(0,0,0,0.04)'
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
        }
      },
      animation: {
        tick: 'tick 260ms cubic-bezier(.2,.9,.3,1.2) both',
        rise: 'rise 220ms ease-out both'
      }
    }
  },
  plugins: []
}
