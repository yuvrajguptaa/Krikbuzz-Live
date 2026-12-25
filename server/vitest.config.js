import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 30000,
    hookTimeout: 60000,
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-key-for-krikbuzz-live-vitest-2026',
      SIMULATOR_ENABLED: 'false',
      AI_PROVIDER: 'groq',
      AI_ALLOW_MOCK: 'false',
    },
  },
});
