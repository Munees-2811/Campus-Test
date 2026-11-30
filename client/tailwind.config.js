/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#0B1324',
          900: '#14213D',
          850: '#19294B',
          800: '#1E3054',
          750: '#253B66',
          700: '#2D4678',
          600: '#3B5894',
          100: '#E2E8F0',
          50: '#F8FAFC',
          DEFAULT: '#14213D',
        },
        electric: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          300: '#93C5FD',
          400: '#38BDF8',
          500: '#0EA5E9',
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E40AF',
          900: '#1E3A8A',
          DEFAULT: '#2563EB'
        },
        status: {
          success: '#16A34A',
          error: '#DC2626',
          warning: '#D97706',
          info: '#0EA5E9'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'glow': '0 0 20px -3px rgba(37, 99, 235, 0.25)',
        'glow-sm': '0 0 10px -2px rgba(37, 99, 235, 0.2)',
      }
    },
  },
  plugins: [],
}
