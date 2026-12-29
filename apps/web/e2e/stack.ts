const firstDatabaseUrl =
  process.env.E2E_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5432/personal_assistant_e2e_test';

// These tests delete data, so never let them run against another database.
if (!new URL(firstDatabaseUrl).pathname.endsWith('_test')) {
  throw new Error('The test database name must end in "_test"');
}

/**
 * Where to find one worker's own web app, API, image storage and database. The
 * API only accepts sessions of the one owner, so workers cannot share them.
 */
export function stack(index: number) {
  // Different ports from development, so both can run at once.
  const port = 3100 + index * 10;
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
    webUrl: `http://localhost:${port}`,
    apiUrl: `http://localhost:${port + 1}`,
    storageUrl: `http://localhost:${port + 2}`,
    databaseUrl: databaseUrl.href,
  };
}
