import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Client, escapeIdentifier } from 'pg';
import { testDatabaseUrl, WORKERS } from './database.js';

const databaseUrls = Array.from({ length: WORKERS }, (_, index) =>
  testDatabaseUrl(index + 1),
);

/** Creates each worker's database, applies all migrations, and tidies up. */
export default async function setup() {
  // PostgreSQL cannot drop the database that the connection is using.
  const server = new URL(testDatabaseUrl(1));
  const name = server.pathname.slice(1);
  server.pathname = '/postgres';
  // The lock belongs to this connection, so it stays open for the whole run.
  const client = new Client({ connectionString: server.href });
  await client.connect();

  try {
    // PostgreSQL releases the lock itself if the run is stopped part-way.
    const { rows } = await client.query<{ taken: boolean }>(
      'SELECT pg_try_advisory_lock(hashtext($1)) AS taken',
      [name],
    );
    if (!rows[0]?.taken) {
      throw new Error(
        `Another test run is using ${name}. Wait for it to finish.`,
      );
    }
    // Left behind if the last run was stopped part-way.
    await dropDatabases(client);
    await Promise.all(
      databaseUrls.map((url) =>
        // If this fails, the error includes what Prisma wrote.
        promisify(execFile)('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
          env: { ...process.env, DATABASE_URL: url },
        }),
      ),
    );
  } catch (error) {
    await client.end();
    throw error;
  }

  return async () => {
    try {
      await dropDatabases(client);
    } finally {
      await client.end();
    }
  };
}

async function dropDatabases(client: Client) {
  for (const url of databaseUrls) {
    const name = new URL(url).pathname.slice(1);
    await client.query(`DROP DATABASE IF EXISTS ${escapeIdentifier(name)}`);
  }
}
