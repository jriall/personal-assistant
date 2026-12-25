export const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5432/personal_assistant_test';

// Tests delete data, so never let them run against another database.
if (!new URL(testDatabaseUrl).pathname.endsWith('_test')) {
  throw new Error('The test database name must end in "_test"');
}
