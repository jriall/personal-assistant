import { defineConfig } from 'vitest/config';
import { WORKERS } from './test/database.js';

export default defineConfig({
  test: {
    include: ['{src,test,evals}/**/*.spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    // Each worker has its own database.
    setupFiles: ['test/use-worker-database.ts'],
    maxWorkers: WORKERS,
    env: {
      PUBLIC_API_URL: 'http://localhost:3000/api',
      GOOGLE_CLIENT_ID: 'test-client',
      GOOGLE_CLIENT_SECRET: 'test-client-secret',
      OWNER_EMAIL: 'owner@example.com',
      MCP_ENABLED: 'true',
      IMAGES_BUCKET: 'images',
      ATTACHMENTS_BUCKET: 'attachments',
      // Nothing is there. Tests that need it start their own.
      IMAGES_ENDPOINT: 'http://localhost:9',
      // Otherwise .env could make the tests ask for a real calendar.
      CALENDAR_IDS: '',
      WEATHER_ENDPOINT: 'http://localhost:9',
      PLANTA_ENDPOINT: 'http://localhost:9',
      OPEN_LIBRARY_ENDPOINT: 'http://localhost:9',
      OPEN_LIBRARY_COVERS_ENDPOINT: 'http://localhost:9',
      // The same for Anthropic, which would also cost money.
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_ENDPOINT: 'http://localhost:9',
      // The same for Firebase, which could reach a real phone.
      FIREBASE_PROJECT_ID: '',
      FCM_ENDPOINT: 'http://localhost:9',
    },
  },
});
