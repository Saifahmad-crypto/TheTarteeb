/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    // Every spacing utility resolves through a CSS variable so a future
    // theme can retune rhythm without component changes.
    spacing: {
      0: 'var(--space-0)',
      px: 'var(--space-px)',
      0.5: 'var(--space-0-5)',
      1: 'var(--space-1)',
      1.5: 'var(--space-1-5)',
      2: 'var(--space-2)',
      2.5: 'var(--space-2-5)',
      3: 'var(--space-3)',
      3.5: 'var(--space-3-5)',
      4: 'var(--space-4)',
      5: 'var(--space-5)',
      6: 'var(--space-6)',
      7: 'var(--space-7)',
      8: 'var(--space-8)',
      9: 'var(--space-9)',
      10: 'var(--space-10)',
      11: 'var(--space-11)',
      12: 'var(--space-12)',
      14: 'var(--space-14)',
      16: 'var(--space-16)',
      20: 'var(--space-20)',
      24: 'var(--space-24)',
      28: 'var(--space-28)',
      32: 'var(--space-32)',
      36: 'var(--space-36)',
      40: 'var(--space-40)',
      44: 'var(--space-44)',
      48: 'var(--space-48)',
      52: 'var(--space-52)',
      56: 'var(--space-56)',
      60: 'var(--space-60)',
      64: 'var(--space-64)',
      72: 'var(--space-72)',
      80: 'var(--space-80)',
      96: 'var(--space-96)'
    },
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
        'accent-pressed': 'rgb(var(--accent-pressed) / <alpha-value>)',
        'accent-soft': 'rgb(var(--accent-soft) / <alpha-value>)',
        'accent-text': 'rgb(var(--accent-text) / <alpha-value>)',
        success: 'rgb(var(--success) / <alpha-value>)',
        warning: 'rgb(var(--warning) / <alpha-value>)',
        'chart-bar': 'rgb(var(--chart-bar) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        danger: 'rgb(var(--danger) / <alpha-value>)',
        scrim: 'rgb(var(--scrim) / <alpha-value>)',
        overlay: 'var(--overlay)',
        'on-accent': 'rgb(var(--on-accent) / <alpha-value>)',
        ring: 'rgb(var(--ring) / <alpha-value>)',
        'scene-line': 'rgb(var(--scene-line) / <alpha-value>)',
        'scene-bg': 'rgb(var(--scene-bg) / <alpha-value>)',
        placeholder: 'rgb(var(--placeholder) / <alpha-value>)',
        'disabled-ink': 'rgb(var(--disabled-ink) / <alpha-value>)',
        chip: 'rgb(var(--chip-bg) / <alpha-value>)',
        'chip-line': 'rgb(var(--chip-line) / <alpha-value>)',
        tag: 'rgb(var(--tag-bg) / <alpha-value>)',
        'tag-ink': 'rgb(var(--tag-ink) / <alpha-value>)',
        label: 'rgb(var(--label) / <alpha-value>)'
      },
      borderRadius: {
        xs: 'var(--radius-xs)',
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-lg)',
        full: 'var(--radius-pill)'
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif']
      },
      fontSize: {
        '2xs': ['0.75rem', { lineHeight: '1.4' }]
      },
      letterSpacing: {
        label: 'var(--label-tracking)'
      },
      boxShadow: {
        paper: '0 1px 2px rgb(var(--shadow) / 0.04)',
        soft: '0 2px 8px rgb(var(--shadow) / 0.08)'
      },
      backdropBlur: {
        xs: '2px',
        sm: '4px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        '2xl': '24px',
        '3xl': '32px'
      },
      transitionTimingFunction: {
        out: 'var(--ease-out)'
      },
      transitionDuration: {
        fast: 'var(--dur-fast)'
      },
      keyframes: {
        tick: {
          '0%': { transform: 'scale(0.6) rotate(-14deg)', opacity: '0' },
          '60%': { transform: 'scale(1.12) rotate(3deg)', opacity: '1' },
          '100%': { transform: 'scale(1) rotate(0)', opacity: '1' }
        },
        rise: {
          '0%': { transform: 'translateY(8px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' }
        }
      },
      animation: {
        tick: 'tick 260ms cubic-bezier(.2,.9,.3,1.2) both',
        rise: 'rise 150ms ease-out both'
      }
    }
  },
  plugins: []
}
