/** @type {import('tailwindcss').Config} */
// Tokens del sistema de diseño (docs/diseno/SISTEMA_DISENO.md). Cambiarlos aquí, no en cada pantalla.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        papel: { DEFAULT: '#F6F3EC', oscuro: '#ECE7DA' },
        superficie: '#FFFFFF',
        tinta: '#1B1F2A',
        silenciado: '#5B6170',
        borde: '#D9D3C5',
        primario: { DEFAULT: '#0F5C5A', hover: '#0B4847' },
        acento: '#E0A526',
        error: { DEFAULT: '#B42318', oscuro: '#912018' },
        exito: '#1E7B4A',
        aviso: '#8A5A00',
      },
      fontFamily: {
        display: ['Georgia', '"Times New Roman"', 'serif'],
        sans: ['system-ui', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
