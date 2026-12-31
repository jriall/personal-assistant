import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Unlike the tests, these ask the real Claude, which needs the key in .env.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  test: {
    include: ['evals/**/*.eval.ts'],
    hookTimeout: 10 * 60 * 1000,
  },
});
