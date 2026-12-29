import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { testDatabaseUrl, WORKERS } from './database.js';

/** Creates each worker's database if needed and applies all migrations. */
export default async function setup() {
  await Promise.all(
    Array.from({ length: WORKERS }, (_, index) =>
      // If this fails, the error includes what Prisma wrote.
      promisify(execFile)('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
        env: { ...process.env, DATABASE_URL: testDatabaseUrl(index + 1) },
      }),
    ),
  );
}
