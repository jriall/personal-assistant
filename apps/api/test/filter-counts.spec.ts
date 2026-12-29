import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

const TODAY = '2026-07-02';

// Only the date, because the database client needs working timers. This runs
// before the app's own setup, so that the session is valid at this time.
beforeEach(
  () =>
    void vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date(`${TODAY}T12:00:00Z`),
    }),
);
afterEach(() => void vi.useRealTimers());

const app = useSignedInApp();
const { send } = app;

async function create(path: string, input: object) {
  const { body } = await send('post', path, input).expect(201);
  return (body as { id: string }).id;
}

type Counts = Record<
  string,
  { total: number; values: { value: string; count: number }[] }
>;

/** Counts by value, with the total as `all`. */
async function count(path: string) {
  const { body } = await send('get', path).expect(200);
  return Object.fromEntries(
    Object.entries(body as Counts).map(([filter, { total, values }]) => [
      filter,
      {
        all: total,
        ...Object.fromEntries(values.map(({ value, count }) => [value, count])),
      },
    ]),
  );
}

const archive = (path: string) => send('post', `${path}/archive`).expect(200);

const lists = ['tasks', 'projects', 'books', 'notes'];

it.each(lists)('requires sign-in to count %s', async (list) => {
  await app.sendSignedOut('get', `/${list}/counts`).expect(401);
});

it.each(lists)('does not count the %s of another user', async (list) => {
  for (const { all } of Object.values(await count(`/${list}/counts`))) {
    expect(all).toBe(0);
  }
});

it.each(lists)('rejects an unknown filter of %s', async (list) => {
  await send('get', `/${list}/counts?areaId=unknown`).expect(400);
});

it('counts a book in each of its areas, but once in the total', async () => {
  const home = await create('/areas', { name: 'Home' });
  const work = await create('/areas', { name: 'Work' });
  await create('/books', { title: 'Both', areaIds: [home, work] });
  await create('/books', { title: 'One', areaIds: [home] });
  await create('/books', { title: 'Neither' });
  await create('/books', { title: 'Read', status: 'read', areaIds: [work] });
  const old = await create('/books', { title: 'Old', areaIds: [home] });
  await archive(`/books/${old}`);

  expect(await count('/books/counts?view=want_to_read')).toEqual({
    area: { all: 3, [home]: 2, [work]: 1, none: 1 },
  });
  // A filter does not limit its own counts.
  expect(await count(`/books/counts?view=read&areaId=${home}`)).toEqual({
    area: { all: 1, [work]: 1 },
  });
  expect(await count('/books/counts?view=archived')).toEqual({
    area: { all: 1, [home]: 1 },
  });
});

it.each(['tasks', 'notes'])(
  'counts %s by project and area, allowing for the other filter',
  async (list) => {
    const home = await create('/areas', { name: 'Home' });
    const kitchen = await create('/projects', {
      name: 'Kitchen',
      areaId: home,
    });
    await create(`/${list}`, { title: 'In project', projectId: kitchen });
    await create(`/${list}`, { title: 'In area', areaId: home });
    await create(`/${list}`, { title: 'Nowhere' });
    const old = await create(`/${list}`, { title: 'Old', areaId: home });
    await archive(`/${list}/${old}`);

    const path = `/${list}/counts?view=active`;
    expect(await count(path)).toEqual({
      project: { all: 3, [kitchen]: 1, none: 2 },
      area: { all: 3, [home]: 2, none: 1 },
    });
    expect(await count(`${path}&areaId=${home}`)).toEqual({
      project: { all: 2, [kitchen]: 1, none: 1 },
      area: { all: 3, [home]: 2, none: 1 },
    });
    expect(await count(`${path}&projectId=${UNKNOWN_ID}`)).toEqual({
      project: { all: 3, [kitchen]: 1, none: 2 },
      area: { all: 0 },
    });
  },
);

it('leaves out the hidden task of a paused recurring task', async () => {
  const id = await create('/recurring-tasks', {
    id: randomUUID(),
    title: 'Water the plants',
    schedule: {
      repeatFrom: 'schedule',
      every: 1,
      unit: 'month',
      startsOn: '2026-07-27',
    },
  });
  expect((await count('/tasks/counts')).project).toEqual({ all: 1, none: 1 });
  await send('post', `/recurring-tasks/${id}/pause`).expect(200);
  expect((await count('/tasks/counts')).project).toEqual({ all: 0 });
});

it('counts projects by status, due date and area', async () => {
  const home = await create('/areas', { name: 'Home' });
  const add = (input: object) => create('/projects', { name: 'A', ...input });
  await add({ dueDate: '2026-07-01', areaId: home });
  await add({ dueDate: TODAY });
  await add({ dueDate: '2026-07-09', status: 'in_progress' });
  await add({ dueDate: '2026-07-10', status: 'in_progress', areaId: home });
  await add({ dueDate: TODAY, status: 'done' });
  await add({});

  expect(await count('/projects/counts?view=active')).toEqual({
    status: { all: 6, not_started: 3, in_progress: 2, done: 1 },
    // One due today is both overdue and due within a week.
    due: { all: 6, overdue: 2, within_week: 2, none: 1 },
    area: { all: 6, [home]: 2, none: 4 },
  });
  expect(
    await count('/projects/counts?view=active&status=not_started&due=overdue'),
  ).toEqual({
    status: { all: 2, not_started: 2 },
    due: { all: 3, overdue: 2, within_week: 1, none: 1 },
    area: { all: 2, [home]: 1, none: 1 },
  });
});
