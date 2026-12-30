import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../src/generated/prisma/client.js';
import { useSignedInApp } from './signed-in-app.js';

interface Waiting {
  pid: number;
}

describe('stuck queries', () => {
  const api = useSignedInApp();
  const logged: unknown[] = [];

  beforeEach(() => {
    logged.length = 0;
    const log = (...message: unknown[]) => void logged.push(...message);
    Logger.overrideLogger({ log: () => undefined, warn: log, error: log });
    return () => Logger.overrideLogger(false);
  });

  it('are stopped by PostgreSQL before Cloud Run ends the request', async () => {
    const limit = Prisma.sql`SELECT current_setting('statement_timeout') AS value`;
    const expected = [{ value: '10s' }];
    // Several at once, so that they need more than one connection.
    const limits = await Promise.all(
      Array.from({ length: 3 }, () => api.prisma.$queryRaw(limit)),
    );
    expect(limits).toEqual([expected, expected, expected]);
    await api.prisma.$transaction(async (db) => {
      expect(await db.$queryRaw(limit)).toEqual(expected);
    });
  });

  // The first is stuck on a query that holds what the user wrote, and the
  // second after that has been written.
  it.each([
    ['saving a task', Prisma.sql`tasks`],
    ['recording its event', Prisma.sql`events`],
  ])('fail safely when stopped while %s', async (_, table) => {
    const { response, pid } = await api.prisma.$transaction(async (other) => {
      await other.$executeRaw`LOCK TABLE ${table} IN SHARE ROW EXCLUSIVE MODE`;
      const response = api
        .send('post', '/tasks', { title: 'Private title' })
        .then((sent) => sent);
      const { pid } = await vi.waitUntil(
        async () => {
          const [waiting] = await other.$queryRaw<Waiting[]>`
            SELECT pid FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`;
          return waiting;
        },
        { timeout: 3000 },
      );
      // Stops it as the time limit does, with the same error code, but without
      // the wait.
      await other.$queryRaw`SELECT pg_cancel_backend(${pid}::int)`;
      return { response: await response, pid };
    });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      statusCode: 500,
      message: 'Internal server error',
    });
    const log = logged.join('\n');
    expect(log).toContain('57014'); // PostgreSQL's code for a stopped query
    expect(log).not.toContain('Private title');

    // Nothing was saved, and the connection is ready to be used again.
    const where = { userId: api.ownerId };
    expect(await api.prisma.task.count({ where })).toBe(0);
    expect(await api.prisma.event.count({ where })).toBe(0);
    const [connection] = await api.prisma.$queryRaw<unknown[]>`
      SELECT state LIKE 'idle in transaction%' AS "isInTransaction"
      FROM pg_stat_activity WHERE pid = ${pid}::int`;
    expect(connection).toEqual({ isInTransaction: false });
    await api.send('post', '/tasks', { title: 'Another' }).expect(201);
  });
});
