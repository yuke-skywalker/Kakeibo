/// <reference types="vitest" />
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // Keep Playwright specs out of Vitest's reach.
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
  },
})
