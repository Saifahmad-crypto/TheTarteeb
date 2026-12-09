/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1A1410',
        surface: '#241C16',
        'surface-2': '#2C231C',
        amber: '#F2A65A',
        cream: '#F3E9DC',
        muted: '#A89888',
        sage: '#8FA88A',
        line: '#3A2E24',
        rust: '#C4694B'
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        lamp: '0 0 0 1px rgba(242,166,90,0.35), 0 8px 30px -12px rgba(242,166,90,0.35)',
        paper: '0 1px 0 rgba(243,233,220,0.04) inset, 0 10px 30px -24px #000'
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
