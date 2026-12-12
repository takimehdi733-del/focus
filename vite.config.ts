import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative base so the app works both at a domain root and under
  // a GitHub Pages project path such as /vanta-focus/.
  base: './',
})
