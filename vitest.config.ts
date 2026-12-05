import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    globals: true,
    include: [
      'src/app/api/v1/tap-tap-adventure/**/*.test.ts',
      'src/app/tap-tap-adventure/**/*.test.ts',
      'src/app/comet-cards/**/*.test.ts',
      'src/app/comet-cards/**/*.test.tsx',
      'src/lib/trivia/**/*.test.ts',
      'src/app/trivia/**/*.test.ts',
      'src/app/micro-land/**/*.test.ts',
      'src/app/postmortem/**/*.test.ts',
      'src/lib/micro-land/**/*.test.ts',
      'src/app/dicebound/**/*.test.ts',
      'src/app/dicebound/**/*.test.tsx',
      'src/lib/dicebound/**/*.test.ts',
      'src/lib/voice-journey/**/*.test.ts',
      'src/lib/singing-journey/**/*.test.ts',
      'src/lib/wishlist/**/*.test.ts',
      'src/lib/clusters/**/*.test.ts',
      'src/app/clusters/**/*.test.ts',
      'src/app/hum/**/*.test.ts',
      'src/app/meteor-coins/**/*.test.ts',
      'src/lib/meteor-coins/**/*.test.ts',
      'src/lib/ai/**/*.test.ts',
      'src/lib/blanks/**/*.test.ts',
      'src/lib/picture-telephone/**/*.test.ts',
      'src/lib/api/**/*.test.ts',
    ],
    coverage: {
      reporter: ['text', 'json', 'html'],
    },
  },
})
