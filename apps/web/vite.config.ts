import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      '@goodpaper/core': path.resolve(import.meta.dirname, '../../packages/core/src/index.ts'),
    },
  },
  server: {
    fs: {
      allow: [path.resolve(import.meta.dirname, '../..')],
    },
  },
})
