import { createHash } from 'node:crypto';

// Each copy of the repository, such as a Git worktree, has its own ports and
// databases, so that tests can run in several at once.
const copy = createHash('sha256')
  .update(import.meta.dirname)
  .digest();

// From 20000 to 29999, with 20 for each copy. Browsers refuse to open some lower
// ports, and Linux gives higher ones to other programs. Two copies could get the
// same ones, but that is rare, and Playwright then says that a port is in use.
const firstPort = 20_000 + (copy.readUInt32BE() % 500) * 20;

const firstDatabaseUrl =
  process.env.E2E_DATABASE_URL ??
  `postgresql://postgres:postgres@localhost:5432/personal_assistant_e2e_${copy.toString('hex', 0, 4)}_test`;

// These tests delete their databases, so never let them run against another one.
if (!new URL(firstDatabaseUrl).pathname.endsWith('_test')) {
  throw new Error('The test database name must end in "_test"');
}

// Each worker has its own apps and database, which take a few seconds to start.
// With more than two, that takes longer than the tests save.
export const stacks = [stack(0), stack(1)];

/**
 * Where to find one worker's own web app, API, image storage, weather,
 * Open Library and database. The API only accepts sessions of the one owner, so workers cannot share them.
 */
export function stack(index: number) {
  const port = firstPort + index * 10;
  const databaseUrl = new URL(firstDatabaseUrl);
  if (index > 0) {
    databaseUrl.pathname = databaseUrl.pathname.replace(
      /_test$/,
      `_${index + 1}_test`,
    );
  }
  return {
    webPort: port,
    apiPort: port + 1,
    storagePort: port + 2,
    weatherPort: port + 3,
    openLibraryPort: port + 4,
    webUrl: `http://localhost:${port}`,
    apiUrl: `http://localhost:${port + 1}`,
    storageUrl: `http://localhost:${port + 2}`,
    weatherUrl: `http://localhost:${port + 3}`,
    openLibraryUrl: `http://localhost:${port + 4}`,
    databaseUrl: databaseUrl.href,
  };
}
