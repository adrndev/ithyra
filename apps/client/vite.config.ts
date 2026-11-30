import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // Relative asset paths so the build also runs from a sub-path (phone preview page).
  base: './',
  plugins: [vue()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
})
