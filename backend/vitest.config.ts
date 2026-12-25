import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 15000,
    env: {
      NODE_ENV: 'test',
      USE_SQLITE_TEST: 'true',
      DISABLE_REDIS_TEST: 'true',
    },
  },
});
