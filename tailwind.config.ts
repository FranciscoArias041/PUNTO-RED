import type { Config } from 'tailwindcss'

export default {
  darkMode: ['class'],
  content: [
    './index.html',
    './src/**/*.{ts,tsx,js,jsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['Poppins','Inter','system-ui','sans-serif'],
        sans: ['Inter','system-ui','sans-serif'],
      },
      colors: {
        bg: {
          DEFAULT: '#0a0a0f',
          deepen: '#07070b',
          card: '#0e0e14',
        },
        brand: {
          DEFAULT: '#ff2b4a',
          soft: '#ff3b6a',
          ring: '#ff1b3a',
        },
        muted: {
          DEFAULT: '#a0a0b3',
        },
      },
      boxShadow: {
        neon: '0 0 0.5rem rgba(255,43,74,.6), 0 0 1.5rem rgba(255,43,74,.4)',
        neonInner: 'inset 0 0 .8rem rgba(255,43,74,.35)',
        glow: '0 0 50px rgba(255,43,74,.15)',
      },
      dropShadow: {
        neon: '0 0 12px rgba(255,43,74,.9)',
      },
      backgroundImage: {
        grid: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,.06) 1px, transparent 0)',
      },
      backgroundSize: {
        grid: '36px 36px',
      },
      keyframes: {
        glow: {
          '0%, 100%': { boxShadow: '0 0 12px rgba(255,43,74,.3)' },
          '50%': { boxShadow: '0 0 24px rgba(255,43,74,.6)' },
        },
        pulseLine: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-4px)' },
        },
      },
      animation: {
        glow: 'glow 3.6s ease-in-out infinite',
        pulseLine: 'pulseLine 1.8s linear infinite',
        float: 'float 6s ease-in-out infinite',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
      },
    },
  },
  plugins: [],
} satisfies Config
