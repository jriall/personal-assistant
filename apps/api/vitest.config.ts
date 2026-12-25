import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './test/database.js';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    env: { DATABASE_URL: testDatabaseUrl },
  },
});
