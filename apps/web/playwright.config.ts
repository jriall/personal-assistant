import { defineConfig, devices } from '@playwright/test';
import { databaseUrl } from './e2e/database';

// Different ports from development, so both can run at once.
const webUrl = 'http://localhost:3100';
const apiUrl = 'http://localhost:3101';
const storageUrl = 'http://localhost:3102';

// Playwright first checks that nothing is using these addresses. On WSL with
// mirrored networking, that hangs for two minutes on 127.0.0.1, but not on ::1.
const overIPv6 = (url: string) => url.replace('localhost', '[::1]');

// Otherwise .env could mix these requests into the traces from development.
const noTraces = { OTEL_EXPORTER_OTLP_ENDPOINT: '' };

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  // The tests share one database.
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: webUrl, trace: 'retain-on-failure' },
  projects: [{ name: 'desktop', use: devices['Desktop Chrome'] }],
  webServer: [
    {
      // Node runs TypeScript itself.
      command: `exec node -e "import('./test/fake-storage.ts').then((fake) => fake.startFakeStorage({ port: 3102, host: '::' }))"`,
      cwd: '../api',
      url: overIPv6(storageUrl),
    },
    {
      command:
        'pnpm exec prisma migrate deploy && exec node --import ../web/e2e/fake-claude.ts dist/main.js',
      cwd: '../api',
      url: overIPv6(`${apiUrl}/health/ready`),
      env: {
        DATABASE_URL: databaseUrl,
        PORT: '3101',
        PUBLIC_API_URL: `${webUrl}/api`,
        GOOGLE_CLIENT_ID: 'e2e',
        GOOGLE_CLIENT_SECRET: 'e2e',
        OWNER_EMAIL: 'owner@example.com',
        IMAGES_BUCKET: 'e2e',
        IMAGES_ENDPOINT: storageUrl,
        MCP_ENABLED: 'true',
        ...noTraces,
      },
    },
    {
      // The same server as the production image, which needs the static files
      // copied next to it.
      command:
        'cp -r .next/static .next/standalone/apps/web/.next/ && exec node .next/standalone/apps/web/server.js',
      url: overIPv6(`${webUrl}/sign-in`),
      env: {
        API_URL: apiUrl,
        IMAGES_URL: `${storageUrl}/e2e/`,
        PORT: '3100',
        HOSTNAME: '::1',
        ...noTraces,
      },
    },
  ],
});
