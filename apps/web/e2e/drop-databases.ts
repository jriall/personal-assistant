import { Client, escapeIdentifier } from 'pg';
import { stacks } from './stack';

/** Leaves nothing behind, because each worktree has its own databases. */
export default async function dropDatabases() {
  for (const { databaseUrl } of stacks) {
    const url = new URL(databaseUrl);
    const name = url.pathname.slice(1);
    // PostgreSQL cannot drop the database that the connection is using.
    url.pathname = '/postgres';
    const client = new Client(url.href);
    await client.connect();
    try {
      // Playwright stops the API after this, so it is still connected.
      await client.query(
        `DROP DATABASE IF EXISTS ${escapeIdentifier(name)} WITH (FORCE)`,
      );
    } finally {
      await client.end();
    }
  }
}
