import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/__tests__/worker-queues/**/*.test.ts'],
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
