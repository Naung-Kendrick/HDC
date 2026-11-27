/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#1E40AF',
        'primary-hover': '#1E3A8A',
        secondary: '#4B5563',
        'n-bg': '#FFFFFF',
        'n-canvas': '#F8F9FA',
        'n-sidebar': '#FAFAFA',
        'n-text': '#111827',
        'n-text-2': '#4B5563',
        'n-text-3': '#6B7280',
        'n-border': '#E5E7EB',
        'n-border-strong': '#D1D5DB',
        'n-hover': '#F3F4F6',
        'n-active': '#E5E7EB',
        'n-accent': '#111827',
      },
      fontFamily: {
        sans: ['Inter', 'HDC Myanmar', 'Pyidaungsu', 'Myanmar Text', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'HDC Myanmar', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        none: '0px',
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.25s cubic-bezier(0.23, 1, 0.32, 1) both',
      },
    },
  },
  plugins: [],
}
