import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Two pages from one codebase and one data store:
//   /         -> the web portal (index.html)
//   /mobile/  -> CLTS Field, the mobile web app (mobile/index.html)
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    fs: {
      allow: [resolve(import.meta.dirname, '..')],
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        mobile: resolve(import.meta.dirname, 'mobile/index.html'),
      },
    },
  },
})
