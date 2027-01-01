import { describe, expect, it, vi } from 'vitest';
import { lockItem } from '../src/prisma/lock-item.js';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

type Item = {
  id: string;
  name: string;
  description: string | null;
  archivedAt: string | null;
  areaId?: string | null;
};

const app = useSignedInApp();
const { send } = app;

async function create(path: string, input: object = { name: 'Home' }) {
  const { body } = await send('post', path, input).expect(201);
  return body as Item;
}

async function list(path: string) {
  const { body } = await send('get', path).expect(200);
  return (body as { items: Item[] }).items;
}

const archive = (path: string, id: string) =>
  send('post', `${path}/${id}/archive`).expect(200);

/** Waits until a request is held up by a change that is still being saved. */
const waitForLock = () =>
  vi.waitFor(async () => {
    const waiting = await app.prisma.$queryRaw<unknown[]>`
      SELECT 1 FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    expect(waiting).toHaveLength(1);
  });

describe.each([
  { path: '/areas', kind: 'areas', extra: {} },
  {
    path: '/projects',
    kind: 'projects',
    extra: { status: 'not_started', dueDate: null, areaId: null },
  },
] as const)('$path', ({ path, kind, extra }) => {
  // The two models have the same methods, but TypeScript cannot call a union.
  const find = (id: string) =>
    kind === 'areas'
      ? app.prisma.area.findUnique({ where: { id } })
      : app.prisma.project.findUnique({ where: { id } });
  const change = (id: string, data: { createdAt?: Date; archivedAt?: Date }) =>
    kind === 'areas'
      ? app.prisma.area.update({ where: { id }, data })
      : app.prisma.project.update({ where: { id }, data });

  it('requires sign-in', () => app.sendSignedOut('get', path).expect(401));

  it('creates, gets and lists an item', async () => {
    const item = await create(path, { name: '  Home ' });
    expect(item).toEqual({
      id: expect.any(String),
      name: 'Home',
      description: null,
      ...extra,
      cover: null,
      images: [],
      attachments: [],
      archivedAt: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    const { body } = await send('get', `${path}/${item.id}`).expect(200);
    expect(body).toEqual(item);
    expect(await list(path)).toEqual([item]);
  });

  it("lists the user's own items from A to Z", async () => {
    for (const name of ['banana', 'Apple', 'cherry']) {
      await create(path, { name });
    }
    const names = async (query: string) =>
      (await list(`${path}${query}`)).map(({ name }) => name);
    expect(await names('')).toEqual(['Apple', 'banana', 'cherry']);
    expect(await names('?view=active&limit=2')).toEqual(['Apple', 'banana']);
  });

  it('lists items with the same name newest first', async () => {
    const newer = await create(path);
    const older = await create(path);
    await change(older.id, { createdAt: new Date('2026-01-01T00:00:00Z') });
    expect((await list(path)).map(({ id }) => id)).toEqual([
      newer.id,
      older.id,
    ]);
  });

  it('lists active or archived items, sorted by name', async () => {
    for (const name of ['banana', 'Apple', 'cherry']) {
      await create(path, { name });
    }
    await archive(path, (await create(path, { name: 'Old' })).id);
    const names = async (query: string) =>
      (await list(`${path}${query}`)).map(({ name }) => name);
    expect(await names('?view=active&sort=name')).toEqual([
      'Apple',
      'banana',
      'cherry',
    ]);
    expect(await names('?view=active&sort=name&direction=desc')).toEqual([
      'cherry',
      'banana',
      'Apple',
    ]);
    expect(await names('?view=archived')).toEqual(['Old']);
    expect(await names('')).toHaveLength(4);
  });

  it.each([
    ['view', '?view=inbox'],
    ['sort', '?sort=title'],
    ['direction', '?sort=name&direction=up'],
  ])('rejects an invalid %s', async (field, query) => {
    const { body } = await send('get', `${path}${query}`).expect(400);
    expect(body).toMatchObject({ fields: [{ field }] });
  });

  it.each([
    ['a missing name', {}, 'name'],
    ['a blank name', { name: '   ' }, 'name'],
    ['an overlong name', { name: 'a'.repeat(201) }, 'name'],
    ['a null name', { name: null }, 'name'],
    ['a null character', { name: 'a\0b' }, 'name'],
    [
      'an overlong description',
      { name: 'a', description: 'a'.repeat(20_001) },
      'description',
    ],
    ['an unknown field', { name: 'a', userId: UNKNOWN_ID }, 'userId'],
  ])('rejects creating with %s', async (_, input, field) => {
    const { body } = await send('post', path, input).expect(400);
    expect(body).toMatchObject({ fields: [{ field }] });
    expect(await list(path)).toEqual([]);
  });

  it('renames an item, even when archived', async () => {
    const { id } = await create(path);
    await archive(path, id);
    const { body } = await send('patch', `${path}/${id}`, { name: 'Work' });
    expect(body).toMatchObject({ id, name: 'Work' });
    expect(await list(path)).toEqual([body]);
  });

  it('sets, keeps, changes and removes a description', async () => {
    const description = '  **Oat**\n';
    const item = await create(path, { name: 'Home', description });
    expect(item.description).toBe(description);
    expect(await list(path)).toEqual([item]);

    const update = async (input: object) =>
      (await send('patch', `${path}/${item.id}`, input).expect(200)).body;
    expect(await update({ name: 'Work' })).toMatchObject({ description });
    expect(await update({ description: 'New' })).toMatchObject({
      name: 'Work',
      description: 'New',
    });
    const removed = await update({ description: null });
    expect(removed).toMatchObject({ name: 'Work', description: null });
    expect(await list(path)).toEqual([removed]);
  });

  it.each([
    { name: '' },
    { name: null },
    { description: 1 },
    { archivedAt: null },
  ])('rejects updating with %j', async (input) => {
    const { id } = await create(path);
    await send('patch', `${path}/${id}`, input).expect(400);
  });

  it('archives an item, which can still be listed and got', async () => {
    const { id } = await create(path);
    const { body } = await archive(path, id);
    expect(body.archivedAt).toEqual(expect.any(String));
    expect(await list(path)).toEqual([body]);
    const got = await send('get', `${path}/${id}`).expect(200);
    expect(got.body).toEqual(body);
  });

  it('keeps the original time when archived twice', async () => {
    const { id } = await create(path);
    const archivedAt = new Date('2026-01-01T00:00:00Z');
    await change(id, { archivedAt });
    const { body } = await archive(path, id);
    expect(body.archivedAt).toBe(archivedAt.toISOString());
  });

  it('restores an item, and does nothing the second time', async () => {
    const { id } = await create(path);
    await archive(path, id);
    const first = await send('post', `${path}/${id}/restore`).expect(200);
    expect(first.body.archivedAt).toBeNull();
    const second = await send('post', `${path}/${id}/restore`).expect(200);
    expect(second.body).toEqual(first.body);
  });

  it('does not support deletion', async () => {
    const { id } = await create(path);
    await send('delete', `${path}/${id}`).expect(404);
    expect(await list(path)).toHaveLength(1);
  });

  describe.each([
    ['get', '', undefined],
    ['patch', '', { name: 'Changed' }],
    ['post', '/archive', undefined],
    ['post', '/restore', undefined],
  ] as const)('%s /:id%s', (method, action, body) => {
    it('returns 404 for a missing item', () =>
      send(method, `${path}/${UNKNOWN_ID}${action}`, body).expect(404));

    it("returns 404 for another user's item and leaves it alone", async () => {
      const id = app.others[kind];
      const before = await find(id);
      await send(method, `${path}/${id}${action}`, body).expect(404);
      expect(before).not.toBeNull();
      expect(await find(id)).toEqual(before);
    });

    it('returns 400 for a malformed ID', () =>
      send(method, `${path}/nope${action}`, body).expect(400));
  });
});

describe("a project's area", () => {
  it('filters and sorts projects', async () => {
    const work = await create('/areas', { name: 'work' });
    const home = await create('/areas', { name: 'Home' });
    await create('/projects', { name: 'Report', areaId: work.id });
    await create('/projects', { name: 'Loose' });
    await create('/projects', { name: 'Garden', areaId: home.id });
    const names = async (query: string) =>
      (await list(`/projects${query}`)).map(({ name }) => name);
    expect(await names(`?areaId=${home.id}`)).toEqual(['Garden']);
    expect(await names(`?areaId=${app.others.areas}`)).toEqual([]);
    // A project without an area is last in both directions.
    expect(await names('?sort=area')).toEqual(['Garden', 'Report', 'Loose']);
    expect(await names('?sort=area&direction=desc')).toEqual([
      'Report',
      'Garden',
      'Loose',
    ]);
  });

  it('is set, kept, changed and removed', async () => {
    const home = await create('/areas');
    const work = await create('/areas');
    const { id, areaId } = await create('/projects', {
      name: 'Garden',
      areaId: home.id,
    });
    expect(areaId).toBe(home.id);

    const update = async (input: object) =>
      (await send('patch', `/projects/${id}`, input).expect(200)).body;
    expect(await update({ name: 'Shed' })).toMatchObject({ areaId: home.id });
    expect(await update({ areaId: work.id })).toMatchObject({
      name: 'Shed',
      areaId: work.id,
    });
    expect(await update({ areaId: null })).toMatchObject({ areaId: null });
  });

  it.each([
    ['malformed', () => 'nope'],
    ['missing', () => UNKNOWN_ID],
    ["another user's", () => app.others.areas],
    [
      'archived',
      async () => {
        const { id } = await create('/areas');
        await archive('/areas', id);
        return id;
      },
    ],
  ])('cannot be one that is %s', async (_, getAreaId) => {
    const areaId = await getAreaId();
    const project = await create('/projects');
    const rejected = { fields: [{ field: 'areaId' }] };

    const input = { name: 'Garden', areaId };
    const created = await send('post', '/projects', input).expect(400);
    expect(created.body).toMatchObject(rejected);
    const updated = await send('patch', `/projects/${project.id}`, {
      areaId,
    }).expect(400);
    expect(updated.body).toMatchObject(rejected);
    expect(await list('/projects')).toEqual([project]);
  });

  it('is checked against a change that is still being saved', async () => {
    const old = await create('/areas');
    const { id } = await create('/projects', { name: 'Shed', areaId: old.id });
    await archive('/areas', old.id);
    const path = `/projects/${id}`;

    const response = await app.prisma.$transaction(async (db) => {
      await db.project.update({ where: { id }, data: { areaId: null } });
      const moveBack = send('patch', path, { areaId: old.id }).then(
        (response) => response,
      );
      await waitForLock();
      // Wrapped, because returning a promise here would wait for it.
      return { moveBack };
    });

    // It could have stayed in the archived area, but it had already left.
    expect((await response.moveBack).status).toBe(400);
    const { body } = await send('get', path).expect(200);
    expect(body).toMatchObject({ areaId: null });
  });

  it('is unaffected by archiving the area', async () => {
    const area = await create('/areas');
    const project = await create('/projects', {
      name: 'Garden',
      areaId: area.id,
    });
    await archive('/areas', area.id);
    expect(await list('/projects')).toEqual([project]);

    // Such as when a form sends every field.
    const input = { name: 'Shed', areaId: area.id };
    const { body } = await send('patch', `/projects/${project.id}`, input);
    expect(body).toMatchObject(input);
  });
});

it.each([
  { path: '/tasks', name: 'title', field: 'projectId', into: 'projects' },
  { path: '/notes', name: 'title', field: 'projectId', into: 'projects' },
  { path: '/projects', name: 'name', field: 'areaId', into: 'areas' },
  { path: '/books', name: 'title', field: 'areaIds', into: 'areas' },
] as const)(
  'nothing in $path can join one of the $into while it is being archived',
  async ({ path, name, field, into }) => {
    const { id } = await create(`/${into}`);
    const value = field === 'areaIds' ? [id] : id;

    const { adding } = await app.prisma.$transaction(async (db) => {
      await lockItem(
        db,
        app.ownerId,
        into === 'projects' ? 'project' : 'area',
        id,
      );
      const change = { where: { id }, data: { archivedAt: new Date() } };
      await (into === 'projects'
        ? db.project.update(change)
        : db.area.update(change));
      const adding = send('post', path, { [name]: 'A', [field]: value }).then(
        (response) => response,
      );
      await waitForLock();
      return { adding };
    });

    expect((await adding).status).toBe(400);
    expect(await list(path)).toEqual([]);
  },
);

it('gives users the London time zone by default', async () => {
  const where = { email: 'owner@example.com' };
  const user = await app.prisma.user.findUnique({ where });
  expect(user?.timeZone).toBe('Europe/London');
});
