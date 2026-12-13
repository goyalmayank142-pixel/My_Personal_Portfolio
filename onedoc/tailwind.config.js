/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        playful: '0 10px 30px -10px rgba(79, 70, 229, 0.14), 0 4px 12px -4px rgba(15, 23, 42, 0.05)',
        soft: '0 6px 20px -6px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
