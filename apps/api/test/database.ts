const firstDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5432/personal_assistant_test';

// Tests delete data, so never let them run against another database.
if (!new URL(firstDatabaseUrl).pathname.endsWith('_test')) {
  throw new Error('The test database name must end in "_test"');
}

/** How many test files run at once. GitHub's runners have four processors. */
export const WORKERS = 4;

/** The database that belongs to one worker. Workers count from 1. */
export function testDatabaseUrl(worker: number) {
  const url = new URL(firstDatabaseUrl);
  if (worker > 1) {
    url.pathname = url.pathname.replace(/_test$/, `_${worker}_test`);
  }
  return url.href;
}
