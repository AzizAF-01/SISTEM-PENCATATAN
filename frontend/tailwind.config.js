/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F7F6F2',
        ink: '#182026',
        muted: '#52606D',
        line: '#E2E0D8',
        brand: {
          DEFAULT: '#17594A',
          hover: '#114438',
          soft: '#EAF3F0'
        }
      }
    }
  },
  plugins: []
}
