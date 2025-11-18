/** @type {import('tailwindcss').Config} */
module.exports = {
  // ESTA SECCIÓN ES CRUCIAL. Tailwind busca clases en estos archivos.
  content: [
    "./public/index.html",
    "./public/script.js",
  ],
  
  theme: {
    extend: {},
  },
  plugins: [],
}