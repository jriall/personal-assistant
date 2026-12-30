import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

describe('tasks', () => {
  const app = useSignedInApp();
  const { send } = app;

  async function create(input: object = { title: 'Buy milk' }) {
    const { body } = await send('post', '/tasks', input).expect(201);
    return body as { id: string; archivedAt: string | null };
  }

  async function list() {
    const { body } = await send('get', '/tasks').expect(200);
    return (body as { items: { id: string }[] }).items;
  }

  it('requires sign-in', () => app.sendSignedOut('get', '/tasks').expect(401));

  it('creates a task', async () => {
    const task = await create({ title: '  Buy milk ', description: 'Oat' });
    expect(task).toEqual({
      id: expect.any(String),
      title: 'Buy milk',
      description: 'Oat',
      action: 'inbox',
      status: 'not_started',
      priority: null,
      dueDate: null,
      projectId: null,
      areaId: null,
      completedAt: null,
      finishedOn: null,
      recurrence: null,
      images: [],
      attachments: [],
      archivedAt: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(await list()).toEqual([task]);
    const { body } = await send('get', `/tasks/${task.id}`).expect(200);
    expect(body).toEqual(task);
  });

  it('creates one task when the same ID is sent twice', async () => {
    const id = randomUUID();
    const input = { id, title: 'Buy milk' };
    const [first, second] = await Promise.all([create(input), create(input)]);
    expect(first).toMatchObject(input);
    expect(second).toEqual(first);
    expect(await list()).toEqual([first]);
    expect(
      await app.prisma.event.count({ where: { name: 'task.created' } }),
    ).toBe(1);
  });

  it('returns the task as it is now when its ID is sent again later', async () => {
    const { body: project } = await send('post', '/projects', {
      name: 'House',
    }).expect(201);
    const { id: projectId } = project as { id: string };
    const input = { id: randomUUID(), title: 'Buy milk', projectId };
    await create(input);
    await send('patch', `/tasks/${input.id}`, { title: 'Buy oat milk' });
    // Nothing new could be added to it.
    await send('post', `/projects/${projectId}/archive`).expect(200);
    expect(await create(input)).toMatchObject({
      id: input.id,
      title: 'Buy oat milk',
    });
    expect(await list()).toHaveLength(1);
  });

  it("refuses the ID of another user's task, without revealing it", async () => {
    const { body } = await send('post', '/tasks', {
      id: app.others.tasks,
      title: 'Buy milk',
    }).expect(409);
    expect(body).toMatchObject({ message: 'This ID is already used' });
    expect(await list()).toEqual([]);
  });

  it("lists the user's own tasks, newest first", async () => {
    const newer = await create();
    const older = await create();
    await app.prisma.task.update({
      where: { id: older.id },
      data: { createdAt: new Date('2026-01-01T00:00:00Z') },
    });
    expect((await list()).map(({ id }) => id)).toEqual([newer.id, older.id]);
  });

  it.each([
    ['a wrong ID', { id: 'a', title: 'a' }, 'id'],
    ['a null ID', { id: null, title: 'a' }, 'id'],
    ['a missing title', {}, 'title'],
    ['a blank title', { title: '   ' }, 'title'],
    ['an overlong title', { title: 'a'.repeat(501) }, 'title'],
    ['a null title', { title: null }, 'title'],
    ['a null character', { title: 'a\0b' }, 'title'],
    [
      'an overlong description',
      { title: 'a', description: 'a'.repeat(20_001) },
      'description',
    ],
    ['an unknown action', { title: 'a', action: 'later' }, 'action'],
    ['a null action', { title: 'a', action: null }, 'action'],
    ['an unknown status', { title: 'a', status: 'paused' }, 'status'],
    ['a null status', { title: 'a', status: null }, 'status'],
    ['an unknown priority', { title: 'a', priority: 'urgent' }, 'priority'],
    [
      'a due date that has a time',
      { title: 'a', dueDate: '2026-01-31T00:00:00Z' },
      'dueDate',
    ],
    [
      'a due date that does not exist',
      { title: 'a', dueDate: '2026-02-30' },
      'dueDate',
    ],
    ['a due date in year 0', { title: 'a', dueDate: '0000-01-01' }, 'dueDate'],
    ['a completion time', { title: 'a', completedAt: null }, 'completedAt'],
    ['an unknown field', { title: 'a', userId: UNKNOWN_ID }, 'userId'],
  ])('rejects creating with %s', async (_, input, field) => {
    const { body } = await send('post', '/tasks', input).expect(400);
    expect(body).toMatchObject({ fields: [{ field }] });
    expect(await list()).toEqual([]);
  });

  it('updates only the given fields', async () => {
    const { id } = await create({ title: 'Buy milk', description: 'Oat' });
    const renamed = await send('patch', `/tasks/${id}`, { title: 'Buy tea' });
    expect(renamed.status).toBe(200);
    expect(renamed.body).toMatchObject({
      title: 'Buy tea',
      description: 'Oat',
    });

    const cleared = await send('patch', `/tasks/${id}`, { description: null });
    expect(cleared.body).toMatchObject({ title: 'Buy tea', description: null });
  });

  it.each([
    { title: '' },
    { title: null },
    { description: 1 },
    { archivedAt: null },
  ])('rejects updating with %j', async (input) => {
    const { id } = await create();
    await send('patch', `/tasks/${id}`, input).expect(400);
  });

  it('archives a task and still lists it', async () => {
    const { id } = await create();
    const { body } = await send('post', `/tasks/${id}/archive`).expect(200);
    expect(body.archivedAt).toEqual(expect.any(String));
    expect(await list()).toEqual([body]);
  });

  it('keeps the original time when archived twice', async () => {
    const { id } = await create();
    const archivedAt = new Date('2026-01-01T00:00:00Z');
    await app.prisma.task.update({ where: { id }, data: { archivedAt } });
    const again = await send('post', `/tasks/${id}/archive`).expect(200);
    expect(again.body.archivedAt).toBe(archivedAt.toISOString());
  });

  it('restores a task, and does nothing the second time', async () => {
    const { id } = await create();
    await send('post', `/tasks/${id}/archive`).expect(200);
    const first = await send('post', `/tasks/${id}/restore`).expect(200);
    expect(first.body.archivedAt).toBeNull();
    const second = await send('post', `/tasks/${id}/restore`).expect(200);
    expect(second.body).toEqual(first.body);
  });

  it('returns an archived task', async () => {
    const { id } = await create();
    const archived = await send('post', `/tasks/${id}/archive`).expect(200);
    const { body } = await send('get', `/tasks/${id}`).expect(200);
    expect(body).toEqual(archived.body);
  });

  it('blocks deleting a user who has tasks', async () => {
    const where = { email: 'other@example.com' };
    await expect(app.prisma.user.delete({ where })).rejects.toMatchObject({
      code: 'P2003',
    });
    expect(await app.prisma.user.count({ where })).toBe(1);
  });

  it('does not support deletion', async () => {
    const { id } = await create();
    await send('delete', `/tasks/${id}`).expect(404);
    expect(await list()).toHaveLength(1);
  });

  describe.each([
    ['get', '', undefined],
    ['patch', '', { title: 'Changed' }],
    ['post', '/archive', undefined],
    ['post', '/restore', undefined],
  ] as const)('%s /tasks/:id%s', (method, action, body) => {
    it('returns 404 for a missing task', () =>
      send(method, `/tasks/${UNKNOWN_ID}${action}`, body).expect(404));

    it("returns 404 for another user's task and leaves it alone", async () => {
      const where = { id: app.others.tasks };
      const before = await app.prisma.task.findUnique({ where });
      await send(method, `/tasks/${app.others.tasks}${action}`, body).expect(
        404,
      );
      expect(before).not.toBeNull();
      expect(await app.prisma.task.findUnique({ where })).toEqual(before);
    });

    it('returns 400 for a malformed ID', () =>
      send(method, `/tasks/nope${action}`, body).expect(400));
  });
});
