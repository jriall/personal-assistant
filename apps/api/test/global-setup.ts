import { execFileSync } from 'node:child_process';
import { testDatabaseUrl } from './database.js';

/** Creates the test database if needed and applies all migrations. */
export default function setup() {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
