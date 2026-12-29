import { defineConfig, devices } from '@playwright/test';
import { stack } from './e2e/stack';

// Each worker has its own apps and database, which take a few seconds to start.
// With more than two, that takes longer than the tests save.
const stacks = [stack(0), stack(1)];

// Playwright first checks that nothing is using these addresses. On WSL with
// mirrored networking, that hangs for two minutes on 127.0.0.1, but not on ::1.
const overIPv6 = (url: string) => url.replace('localhost', '[::1]');

// Otherwise .env could mix these requests into the traces from development.
const noTraces = { OTEL_EXPORTER_OTLP_ENDPOINT: '' };

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: stacks.length,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { trace: 'retain-on-failure' },
  projects: [{ name: 'desktop', use: devices['Desktop Chrome'] }],
  webServer: stacks.flatMap((stack) => [
    {
      // Node runs TypeScript itself.
      command: `exec node -e "import('./test/fake-storage.ts').then((fake) => fake.startFakeStorage({ port: ${stack.storagePort}, host: '::' }))"`,
      cwd: '../api',
      url: overIPv6(stack.storageUrl),
    },
    {
      command:
        'pnpm exec prisma migrate deploy && exec node --import ../web/e2e/fake-claude.ts dist/main.js',
      cwd: '../api',
      url: overIPv6(`${stack.apiUrl}/health/ready`),
      env: {
        DATABASE_URL: stack.databaseUrl,
        PORT: String(stack.apiPort),
        PUBLIC_API_URL: `${stack.webUrl}/api`,
        GOOGLE_CLIENT_ID: 'e2e',
        GOOGLE_CLIENT_SECRET: 'e2e',
        OWNER_EMAIL: 'owner@example.com',
        IMAGES_BUCKET: 'e2e',
        IMAGES_ENDPOINT: stack.storageUrl,
        MCP_ENABLED: 'true',
        ...noTraces,
      },
    },
    {
      // The same server as the production image, which needs the static files
      // copied next to it.
      command:
        'cp -r .next/static .next/standalone/apps/web/.next/ && exec node .next/standalone/apps/web/server.js',
      url: overIPv6(`${stack.webUrl}/sign-in`),
      env: {
        API_URL: stack.apiUrl,
        IMAGES_URL: `${stack.storageUrl}/e2e/`,
        PORT: String(stack.webPort),
        HOSTNAME: '::1',
        ...noTraces,
      },
    },
  ]),
});
