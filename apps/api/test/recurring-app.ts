import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { Task } from '../src/tasks/task.dto.js';
import { useSignedInApp } from './signed-in-app.js';

/**
 * The same as `useSignedInApp`, for testing tasks that repeat. Each test starts
 * on 1 January 2027 and can travel to another day. After each one, everything
 * that changed must also be in the events.
 */
export function useRecurringApp() {
  const app = useSignedInApp();
  const { send } = app;

  /** Changes what day it is, without signing anyone out. */
  async function travelTo(date: string) {
    vi.useFakeTimers({ now: new Date(`${date}T12:00:00Z`), toFake: ['Date'] });
    await app.prisma.session.updateMany({
      data: { expiresAt: new Date('2030-01-01') },
    });
  }

  beforeEach(() => travelTo('2027-01-01'));

  afterEach(async () => {
    vi.useRealTimers();
    const mismatches = await app.prisma.$queryRaw`
      SELECT m.* FROM event_mismatches m
      JOIN item_states i ON i.item_id = m.item_id
      WHERE i.user_id = ${app.ownerId}::uuid`;
    expect(mismatches).toEqual([]);
  });

  async function update(id: string, input: object) {
    const { body } = await send('patch', `/tasks/${id}`, input).expect(200);
    return body as Task;
  }
  async function list(query = '') {
    const { body } = await send('get', `/tasks${query}`).expect(200);
    return (body as { items: Task[] }).items;
  }
  /** The one that is open. There must never be another. */
  async function findOpen() {
    const open = (await list()).filter(({ completedAt }) => !completedAt);
    expect(open.length).toBeLessThanOrEqual(1);
    return open[0];
  }

  return {
    app,
    travelTo,
    update,
    list,
    findOpen,
    async get(id: string) {
      const { body } = await send('get', `/tasks/${id}`).expect(200);
      return body as Task;
    },
    async act(id: string, action: 'archive' | 'restore') {
      const { body } = await send('post', `/tasks/${id}/${action}`).expect(200);
      return body as Task;
    },
    finish: (id: string, input: object = {}) =>
      update(id, { status: 'done', ...input }),
    skip: (id: string) => update(id, { status: 'not_doing' }),
    reopen: (id: string) => update(id, { status: 'not_started' }),
    async getOpen() {
      const open = await findOpen();
      if (!open) throw new Error('Nothing is open');
      return open;
    },
  };
}
