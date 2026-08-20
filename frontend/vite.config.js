/**
 * vite.config.js — Bromine Plant Analytics Frontend
 *
 * IMPORTANT: This project is deployed on a Windows UNC network drive (Z:\)
 * whose volume label "Data Science" contains a space. This causes a known bug
 * in Vite 5.x / Rollup where `import.meta.url` resolution corrupts the path
 * from  "Z:\"  to  "Z:\ Science\" when it round-trips through UNC→drive-letter.
 *
 * Fix: We use `process.cwd()` (which Node always resolves correctly via the
 * Win32 GetCurrentDirectory API) and hard-wire both `root` and
 * `build.rollupOptions.input` so Rollup never needs to derive the path itself.
 */

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// process.cwd() is the only fully reliable path on Windows UNC-mapped drives.
// It returns the real Win32 path (e.g. "Z:\Bromine-Efficiency\frontend") without
// any UNC round-trip corruption.  We call this ONCE and reuse it everywhere.
const ROOT = process.cwd()

export default defineConfig({
  root: ROOT,

  plugins: [react()],

  resolve: {
    preserveSymlinks: true,
    alias: {
      '@': path.join(ROOT, 'src'),
    },
  },

  build: {
    outDir: path.join(ROOT, 'dist'),
    emptyOutDir: true,

    rollupOptions: {
      preserveSymlinks: true,
      // Use relative input 'index.html' to bypass UNC path corruption in Rollup
      input: 'index.html',
    },
  },

  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
