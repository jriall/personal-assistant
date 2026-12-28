import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './test/database.js';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    // Test files share one database.
    fileParallelism: false,
    env: {
      DATABASE_URL: testDatabaseUrl,
      PUBLIC_API_URL: 'http://localhost:3000/api',
      GOOGLE_CLIENT_ID: 'test-client',
      GOOGLE_CLIENT_SECRET: 'test-client-secret',
      OWNER_EMAIL: 'owner@example.com',
      MCP_ENABLED: 'true',
      IMAGES_BUCKET: 'images',
      // Nothing is there. Tests that need it start their own.
      IMAGES_ENDPOINT: 'http://localhost:9',
    },
  },
});
