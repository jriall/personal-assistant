import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { SessionService } from '../src/auth/session.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearDatabase } from './clear-database.js';

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('tasks', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let othersId: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    const owner = await prisma.user.create({
      data: { email: 'owner@example.com' },
    });
    token = await app.get(SessionService).create(owner.id);
    const other = await prisma.user.create({
      data: {
        email: 'other@example.com',
        tasks: { create: { title: 'Private' } },
      },
      include: { tasks: true },
    });
    othersId = other.tasks[0]?.id ?? '';
  });

  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  const send = (
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    body?: object,
  ) =>
    request(app.getHttpServer())
      [method](path)
      .auth(token, { type: 'bearer' })
      .send(body);

  async function create(input: object = { title: 'Buy milk' }) {
    const { body } = await send('post', '/tasks', input).expect(201);
    return body as { id: string; archivedAt: string | null };
  }

  async function list() {
    const { body } = await send('get', '/tasks').expect(200);
    return (body as { items: { id: string }[] }).items;
  }

  it('requires sign-in', () =>
    request(app.getHttpServer()).get('/tasks').expect(401));

  it('creates a task', async () => {
    const task = await create({ title: '  Buy milk ', description: 'Oat' });
    expect(task).toEqual({
      id: expect.any(String),
      title: 'Buy milk',
      description: 'Oat',
      archivedAt: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(await list()).toEqual([task]);
  });

  it("lists the user's own tasks, newest first", async () => {
    const newer = await create();
    const older = await create();
    await prisma.task.update({
      where: { id: older.id },
      data: { createdAt: new Date('2026-01-01T00:00:00Z') },
    });
    expect((await list()).map(({ id }) => id)).toEqual([newer.id, older.id]);
  });

  it.each([
    ['a missing title', {}, 'title'],
    ['a blank title', { title: '   ' }, 'title'],
    ['an overlong title', { title: 'a'.repeat(501) }, 'title'],
    ['a null title', { title: null }, 'title'],
    ['a null character', { title: 'a\0b' }, 'title'],
    [
      'an overlong description',
      { title: 'a', description: 'a'.repeat(10_001) },
      'description',
    ],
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
    await prisma.task.update({ where: { id }, data: { archivedAt } });
    const again = await send('post', `/tasks/${id}/archive`).expect(200);
    expect(again.body.archivedAt).toBe(archivedAt.toISOString());
  });

  it('blocks deleting a user who has tasks', async () => {
    const where = { email: 'other@example.com' };
    await expect(prisma.user.delete({ where })).rejects.toMatchObject({
      code: 'P2003',
    });
    expect(await prisma.user.count({ where })).toBe(1);
  });

  it('does not support deletion', async () => {
    const { id } = await create();
    await send('delete', `/tasks/${id}`).expect(404);
    expect(await list()).toHaveLength(1);
  });

  describe.each([
    ['patch', '', { title: 'Changed' }],
    ['post', '/archive', undefined],
  ] as const)('%s /tasks/:id%s', (method, action, body) => {
    it('returns 404 for a missing task', () =>
      send(method, `/tasks/${UNKNOWN_ID}${action}`, body).expect(404));

    it("returns 404 for another user's task and leaves it alone", async () => {
      const where = { id: othersId };
      const before = await prisma.task.findUnique({ where });
      await send(method, `/tasks/${othersId}${action}`, body).expect(404);
      expect(before).not.toBeNull();
      expect(await prisma.task.findUnique({ where })).toEqual(before);
    });

    it('returns 400 for a malformed ID', () =>
      send(method, `/tasks/nope${action}`, body).expect(400));
  });
});
