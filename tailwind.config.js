/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Russo One"', 'Rubik', 'system-ui', 'sans-serif'],
        body: ['Rubik', 'system-ui', 'sans-serif'],
      },
      animation: {
        'float-up': 'floatUp 1.15s ease-out forwards',
        'pop-in': 'popIn .45s cubic-bezier(.2,1.6,.4,1) both',
        'pulse-glow': 'pulseGlow 1.6s ease-in-out infinite',
        'confetti-fall': 'confettiFall 2.6s linear infinite',
        'spin-slow': 'spin 9s linear infinite',
        'shine': 'shine 2.4s linear infinite',
        'bob': 'bob 3.2s ease-in-out infinite',
        'blink-soft': 'blinkSoft 1.1s ease-in-out infinite',
      },
      keyframes: {
        floatUp: {
          '0%': { opacity: 0, transform: 'translateY(10px) scale(.7)' },
          '15%': { opacity: 1, transform: 'translateY(0) scale(1.15)' },
          '100%': { opacity: 0, transform: 'translateY(-90px) scale(.9)' },
        },
        popIn: {
          '0%': { opacity: 0, transform: 'scale(.4)' },
          '100%': { opacity: 1, transform: 'scale(1)' },
        },
        pulseGlow: {
          '0%,100%': { boxShadow: '0 0 22px 2px rgba(255,196,0,.45), inset 0 0 18px rgba(255,255,255,.25)' },
          '50%': { boxShadow: '0 0 44px 8px rgba(255,150,20,.65), inset 0 0 26px rgba(255,255,255,.4)' },
        },
        confettiFall: {
          '0%': { transform: 'translateY(-10vh) rotate(0deg)', opacity: 1 },
          '100%': { transform: 'translateY(110vh) rotate(720deg)', opacity: .8 },
        },
        shine: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        bob: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        blinkSoft: {
          '0%,100%': { opacity: 1 },
          '50%': { opacity: .45 },
        },
      },
    },
  },
  plugins: [],
}
