import { defineConfig, devices } from '@playwright/test';
import { databaseUrl } from './e2e/database';

// Different ports from development, so both can run at once.
const webUrl = 'http://localhost:3100';
const apiUrl = 'http://localhost:3101';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  // The tests share one database.
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: webUrl, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
  webServer: [
    {
      command: 'pnpm exec prisma migrate deploy && exec node dist/main.js',
      cwd: '../api',
      url: `${apiUrl}/health/ready`,
      env: {
        DATABASE_URL: databaseUrl,
        PORT: '3101',
        PUBLIC_API_URL: `${webUrl}/api`,
        GOOGLE_CLIENT_ID: 'e2e',
        GOOGLE_CLIENT_SECRET: 'e2e',
        OWNER_EMAIL: 'owner@example.com',
      },
    },
    {
      // The same server as the production image, which needs the static files
      // copied next to it.
      command:
        'cp -r .next/static .next/standalone/apps/web/.next/ && exec node .next/standalone/apps/web/server.js',
      url: `${webUrl}/sign-in`,
      env: { API_URL: apiUrl, PORT: '3100', HOSTNAME: 'localhost' },
    },
  ],
});
