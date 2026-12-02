import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Publicado em https://leandranb.github.io/margem/
export default defineConfig({
  base: '/margem/',
  plugins: [react()],
})
