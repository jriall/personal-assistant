import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import tests from './vitest.config.js';

// Unlike the tests, these ask the real Claude, which needs the key in .env.
if (existsSync('.env')) process.loadEnvFile('.env');

const hookTimeout = 20 * 60 * 1000;

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'morning-briefing',
          include: ['evals/morning-briefing/*.eval.ts'],
          hookTimeout,
        },
      },
      {
        test: {
          name: 'area-suggestions',
          include: ['evals/area-suggestions/*.eval.ts'],
        },
      },
      {
        test: {
          name: 'mcp',
          include: ['evals/mcp/*.eval.ts'],
          hookTimeout,
          // Runs the API as the tests do, with a database of its own.
          globalSetup: tests.test?.globalSetup,
          setupFiles: tests.test?.setupFiles,
          env: {
            ...tests.test?.env,
            ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY ?? '',
          },
        },
      },
    ],
  },
});
