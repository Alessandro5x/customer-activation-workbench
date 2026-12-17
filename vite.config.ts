import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the built site works from a GitHub Pages sub-path.
  base: './',
  plugins: [react()],
  test: { environment: 'node' },
})
