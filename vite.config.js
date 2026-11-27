import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' hace que la página funcione en cualquier dirección de GitHub Pages
export default defineConfig({
  plugins: [react()],
  base: './',
})
