import { defineConfig, devices } from '@playwright/test';
import { stacks } from './e2e/stack';

// Playwright first checks that nothing is using these addresses. On WSL with
// mirrored networking, that hangs for two minutes on 127.0.0.1, but not on ::1.
const overIPv6 = (url: string) => url.replace('localhost', '[::1]');

// Otherwise .env could mix these requests into the traces from development.
const noTraces = { OTEL_EXPORTER_OTLP_ENDPOINT: '' };

export default defineConfig({
  testDir: 'e2e',
  globalTeardown: './e2e/drop-databases.ts',
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: stacks.length,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    trace: 'retain-on-failure',
    // Playwright hides scroll bars, which would also hide what they move.
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
  },
  projects: [{ name: 'desktop', use: devices['Desktop Chrome'] }],
  webServer: stacks.flatMap((stack) => [
    {
      // Node runs TypeScript itself.
      command: `exec node -e "import('./test/fake-storage.ts').then((fake) => fake.startFakeStorage({ port: ${stack.storagePort}, host: '::' }))"`,
      cwd: '../api',
      url: overIPv6(stack.storageUrl),
    },
    {
      command: `exec node -e "import('./test/fake-open-meteo.ts').then((fake) => fake.startFakeOpenMeteo({ port: ${stack.weatherPort}, host: '::' }))"`,
      cwd: '../api',
      url: overIPv6(stack.weatherUrl),
    },
    {
      command: `exec node -e "import('./test/fake-open-library.ts').then((fake) => fake.startFakeOpenLibrary({ port: ${stack.openLibraryPort}, host: '::' }))"`,
      cwd: '../api',
      url: overIPv6(stack.openLibraryUrl),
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
        ATTACHMENTS_BUCKET: 'e2e-attachments',
        IMAGES_ENDPOINT: stack.storageUrl,
        WEATHER_ENDPOINT: stack.weatherUrl,
        OPEN_LIBRARY_ENDPOINT: stack.openLibraryUrl,
        OPEN_LIBRARY_COVERS_ENDPOINT: stack.openLibraryUrl,
        MCP_ENABLED: 'true',
        // Otherwise .env could make the tests ask the real Anthropic.
        ANTHROPIC_API_KEY: '',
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
