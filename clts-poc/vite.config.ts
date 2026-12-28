import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Two apps from one codebase and one data store, and a guide:
//   /         -> the web portal (index.html)
//   /mobile/  -> CLTS Field, the mobile web app (mobile/index.html)
//   /guide/   -> the guide, a plain page (guide/index.html)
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
        guide: resolve(import.meta.dirname, 'guide/index.html'),
      },
    },
  },
})
