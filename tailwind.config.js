/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}", // Baris ini wajib ada agar Tailwind membaca file App.jsx
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}