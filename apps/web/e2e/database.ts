import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { BrowserContext } from '@playwright/test';
import { Client } from 'pg';

export const databaseUrl =
  process.env.E2E_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5432/personal_assistant_e2e_test';

// These tests delete data, so never let them run against another database.
if (!new URL(databaseUrl).pathname.endsWith('_test')) {
  throw new Error('The test database name must end in "_test"');
}

/**
 * Starts with an empty database and a signed-in browser. Google does not allow
 * automated sign-in, and the app has no way to bypass it.
 */
export async function signIn(context: BrowserContext, baseURL: string) {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const userId = randomUUID();
  const client = new Client(databaseUrl);
  await client.connect();
  try {
    await client.query('TRUNCATE users CASCADE');
    await client.query(
      `INSERT INTO users (id, email, updated_at)
       VALUES ($1, 'owner@example.com', now())`,
      [userId],
    );
    await client.query(
      `INSERT INTO sessions (id, token_hash, user_id, expires_at)
       VALUES ($1, $2, $3, now() + interval '1 hour')`,
      [randomUUID(), tokenHash, userId],
    );
  } finally {
    await client.end();
  }
  await context.addCookies([
    {
      name: 'session',
      value: token,
      url: baseURL,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
}

/** Signs the same user in on another device. */
export async function signInElsewhere(deviceName: string) {
  const client = new Client(databaseUrl);
  await client.connect();
  try {
    await client.query(
      `INSERT INTO sessions (id, token_hash, user_id, device_name, expires_at)
       SELECT $1, $2, id, $3, now() + interval '1 hour' FROM users`,
      [randomUUID(), randomUUID(), deviceName],
    );
  } finally {
    await client.end();
  }
}

/** Adds tasks to the inbox, called "Task 1", "Task 2" and so on. */
export async function addInboxTasks(count: number) {
  const client = new Client(databaseUrl);
  await client.connect();
  try {
    await client.query(
      `INSERT INTO tasks (id, user_id, title, updated_at)
       SELECT gen_random_uuid(), users.id, 'Task ' || number, now()
       FROM users, generate_series(1, $1::int) AS number`,
      [count],
    );
  } finally {
    await client.end();
  }
}
