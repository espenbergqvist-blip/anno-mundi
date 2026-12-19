import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/*/src/**/*.test.ts',
      'tests/sim/**/*.test.ts',
      'tests/multiplayer/**/*.test.ts',
      'tools/**/*.test.ts',
    ],
    environment: 'node',
    setupFiles: ['tests/setup/verify.ts'],
    coverage: {
      provider: 'v8',
      include: ['packages/sim/src/**/*.ts', 'packages/ai/src/**/*.ts'],
      exclude: ['**/*.test.ts', 'packages/sim/src/index.ts', 'packages/sim/src/testing/**'],
      thresholds: { lines: 80 },
      reporter: ['text-summary', 'text'],
    },
  },
});
