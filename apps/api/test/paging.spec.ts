import { beforeEach, describe, expect, it } from 'vitest';
import { useSignedInApp } from './signed-in-app.js';

type List = { items: { id: string }[]; total: number };

const app = useSignedInApp();
let userId: string;

beforeEach(async () => {
  const owner = await app.prisma.user.findUniqueOrThrow({
    where: { email: 'owner@example.com' },
  });
  userId = owner.id;
});

const list = async (path: string) =>
  (await app.send('get', path).expect(200)).body as List;

// Items that tie on everything but their ID are the hardest to page through.
const createdAt = new Date('2026-07-01T09:00:00Z');
const rows = (count: number) => Array.from({ length: count });

const create = {
  tasks: (count: number) =>
    app.prisma.task.createMany({
      data: rows(count).map(() => ({ userId, title: 'Same', createdAt })),
    }),
  projects: (count: number) =>
    app.prisma.project.createMany({
      data: rows(count).map(() => ({ userId, name: 'Same', createdAt })),
    }),
  areas: (count: number) =>
    app.prisma.area.createMany({
      data: rows(count).map(() => ({ userId, name: 'Same', createdAt })),
    }),
  books: (count: number) =>
    app.prisma.book.createMany({
      data: rows(count).map(() => ({ userId, title: 'Same', createdAt })),
    }),
  notes: (count: number) =>
    app.prisma.note.createMany({
      data: rows(count).map(() => ({
        userId,
        title: 'Same',
        createdAt,
        updatedAt: createdAt,
      })),
    }),
  birthdays: (count: number) =>
    app.prisma.birthday.createMany({
      data: rows(count).map(() => ({
        userId,
        name: 'Same',
        day: 3,
        month: 7,
        createdAt,
      })),
    }),
  // The owner is already signed in once.
  sessions: (count: number) =>
    app.prisma.session.createMany({
      data: rows(count - 1).map((_, index) => ({
        userId,
        tokenHash: `hash ${index}`,
        lastUsedAt: createdAt,
        expiresAt: new Date(Date.now() + 60_000),
      })),
    }),
};
const names = Object.keys(create) as (keyof typeof create)[];

describe.each(names)('%s', (name) => {
  it('are returned a page at a time, with how many there are', async () => {
    await create[name](55);
    const pages = [
      await list(`/${name}?limit=25`),
      await list(`/${name}?limit=25&offset=25`),
      await list(`/${name}?limit=25&offset=50`),
    ];
    expect(pages.map(({ items }) => items.length)).toEqual([25, 25, 5]);
    expect(pages.map(({ total }) => total)).toEqual([55, 55, 55]);

    const all = await list(`/${name}`);
    expect(all.total).toBe(55);
    expect(new Set(all.items.map(({ id }) => id)).size).toBe(55);
    expect(pages.flatMap(({ items }) => items)).toEqual(all.items);
  });

  it('are counted when a page is exactly full, or past the end', async () => {
    await create[name](3);
    const counts = async (query: string) => {
      const { items, total } = await list(`/${name}?${query}`);
      return [items.length, total];
    };
    expect(await counts('limit=3')).toEqual([3, 3]);
    expect(await counts('limit=3&offset=3')).toEqual([0, 3]);
    expect(await counts('offset=1')).toEqual([2, 3]);
  });

  it.each([
    'limit=0',
    'limit=101',
    'limit=1.5',
    'limit=many',
    'limit=',
    'offset=-1',
    'offset=1e21',
  ])('reject %s', async (query) => {
    await app.send('get', `/${name}?${query}`).expect(400);
  });
});

it('counts only what matches the filters', async () => {
  const add = async (path: string, input: object) => {
    const { body } = await app.send('post', path, input).expect(201);
    return (body as { id: string }).id;
  };
  const areaId = await add('/areas', { name: 'Home' });
  const projectId = await add('/projects', { name: 'Kitchen', areaId });
  await add('/projects', { name: 'Elsewhere' });
  await add('/tasks', { title: 'In the project', projectId });
  await add('/tasks', { title: 'In the area', areaId });
  await add('/tasks', { title: 'Done', areaId, status: 'done' });
  await add('/tasks', { title: 'Elsewhere' });
  await add('/books', { title: 'In the area', areaIds: [areaId] });
  await add('/books', { title: 'Also in the area', areaIds: [areaId] });
  await add('/books', { title: 'Elsewhere' });

  await add('/notes', { title: 'In the project', projectId });
  await add('/notes', { title: 'In the area', areaId });
  await add('/notes', { title: 'Elsewhere' });

  const total = async (path: string) => (await list(`${path}&limit=1`)).total;
  expect(await total(`/tasks?areaId=${areaId}`)).toBe(3);
  expect(await total(`/tasks?view=inbox&areaId=${areaId}`)).toBe(2);
  expect(await total(`/tasks?projectId=${projectId}&sort=title`)).toBe(1);
  expect(await total(`/projects?areaId=${areaId}`)).toBe(1);
  expect(await total('/projects?view=active&sort=area')).toBe(2);
  expect(await total(`/books?areaId=${areaId}`)).toBe(2);
  expect(await total(`/notes?areaId=${areaId}`)).toBe(2);
  expect(await total('/notes?projectId=none')).toBe(2);
  expect(await total('/areas?view=archived')).toBe(0);
});
