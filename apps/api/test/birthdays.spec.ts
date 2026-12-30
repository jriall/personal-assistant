import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Birthday, BirthdayList } from '../src/birthdays/birthday.dto.js';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

const app = useSignedInApp();
const { send } = app;

const setNow = (now: string) =>
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });

beforeEach(async () => {
  setNow('2026-07-02T12:00:00Z');
  // The owner signed in at the real time, which may be long before this.
  await app.prisma.session.updateMany({
    data: { expiresAt: new Date('2100-01-01T00:00:00Z') },
  });
});
afterEach(() => {
  vi.useRealTimers();
});

const create = async (input: object) =>
  (await send('post', '/birthdays', input).expect(201)).body as Birthday;

const list = async (query = '') =>
  (await send('get', `/birthdays${query}`).expect(200)).body as BirthdayList;

const names = async (query?: string) =>
  (await list(query)).items.map(({ name }) => name);

it('creates a birthday, and says when it is next', async () => {
  const input = { name: ' Ada ', day: 3, month: 7, year: 1990 };
  const birthday = await create(input);
  expect(birthday).toEqual({
    id: expect.any(String) as string,
    name: 'Ada',
    day: 3,
    month: 7,
    year: 1990,
    nextDate: '2026-07-03',
    nextAge: 36,
    archivedAt: null,
    createdAt: expect.any(String) as string,
    updatedAt: expect.any(String) as string,
  });
  expect(await list()).toEqual({ items: [birthday], total: 1 });
});

it('does not need a year', async () => {
  expect(await create({ name: 'Ada', day: 29, month: 2 })).toMatchObject({
    year: null,
    nextDate: '2027-02-28',
    nextAge: null,
  });
});

it('lists the soonest first, over the end of the year', async () => {
  for (const [name, day, month] of [
    ['yesterday', 1, 7],
    ['new year', 1, 1],
    ['today', 2, 7],
    ['December', 31, 12],
    ['Tomorrow B', 3, 7],
    ['tomorrow a', 3, 7],
  ]) {
    await create({ name, day, month });
  }
  expect(await names()).toEqual([
    'today',
    'tomorrow a',
    'Tomorrow B',
    'December',
    'new year',
    'yesterday',
  ]);
});

// Birthdays that tie are the soonest first in both directions.
it.each([
  ['name', ['ada', 'Ada', 'Bob', 'Cleo'], ['Cleo', 'Bob', 'ada', 'Ada']],
  ['date', ['Cleo', 'Ada', 'ada', 'Bob'], ['Bob', 'ada', 'Ada', 'Cleo']],
  ['nextDate', ['ada', 'Bob', 'Cleo', 'Ada'], ['Ada', 'Cleo', 'Bob', 'ada']],
])('can be sorted by %s', async (sort, ascending, descending) => {
  // Today is 2 July. The years are in another order, which has no effect.
  await create({ name: 'Bob', day: 31, month: 12, year: 1950 });
  await create({ name: 'Ada', day: 1, month: 7, year: 2000 });
  await create({ name: 'Cleo', day: 1, month: 1 });
  await create({ name: 'ada', day: 2, month: 7, year: 1990 });
  expect(await names(`?sort=${sort}`)).toEqual(ascending);
  expect(await names(`?sort=${sort}&direction=desc`)).toEqual(descending);
  expect(await names(`?sort=${sort}&limit=2&offset=2`)).toEqual(
    ascending.slice(2),
  );
});

it.each([
  ['sort', '?sort=year'],
  ['direction', '?sort=name&direction=up'],
])('rejects an invalid %s', async (field, query) => {
  const { body } = await send('get', `/birthdays${query}`).expect(400);
  expect(body).toMatchObject({ fields: [{ field }] });
});

it('keeps 29 February first when it is on the 28th', async () => {
  await create({ name: 'leap', day: 29, month: 2 });
  await create({ name: 'March', day: 1, month: 3 });
  setNow('2027-02-28T12:00:00Z');
  expect(await names()).toEqual(['leap', 'March']);
  setNow('2027-03-01T12:00:00Z');
  expect(await names()).toEqual(['March', 'leap']);
});

it("uses the user's time zone to decide which day it is", async () => {
  await create({ name: 'Ada', day: 3, month: 7, year: 1990 });
  // Already 4 July in London.
  setNow('2026-07-03T23:30:00Z');
  expect((await list()).items).toMatchObject([
    { nextDate: '2027-07-03', nextAge: 37 },
  ]);
});

it('changes only the fields that are sent', async () => {
  const { id } = await create({ name: 'Ada', day: 3, month: 7, year: 1990 });
  const change = async (input: object) =>
    (await send('patch', `/birthdays/${id}`, input).expect(200)).body as object;
  expect(await change({ name: 'Eve' })).toMatchObject({
    name: 'Eve',
    day: 3,
    month: 7,
    year: 1990,
  });
  expect(await change({ year: null, day: 4 })).toMatchObject({
    name: 'Eve',
    day: 4,
    month: 7,
    year: null,
    nextAge: null,
  });
});

it('archives and restores a birthday', async () => {
  await create({ name: 'Kept', day: 1, month: 1 });
  const { id } = await create({ name: 'Old', day: 2, month: 1 });
  const archive = async () =>
    (await send('post', `/birthdays/${id}/archive`).expect(200))
      .body as Birthday;
  const { archivedAt } = await archive();
  expect(archivedAt).not.toBeNull();
  expect((await archive()).archivedAt).toBe(archivedAt);
  expect(await names('?view=active')).toEqual(['Kept']);
  expect(await names('?view=archived')).toEqual(['Old']);
  expect(await names()).toEqual(['Kept', 'Old']);

  await send('post', `/birthdays/${id}/restore`).expect(200);
  expect(await names('?view=active')).toEqual(['Kept', 'Old']);
});

describe('refuses', () => {
  const valid = { name: 'Ada', day: 3, month: 7, year: 1990 };

  it.each([
    ['no name', { name: ' ' }, 'name'],
    ['no day', { day: undefined }, 'day'],
    ['day 0', { day: 0 }, 'day'],
    ['a day that is not in the month', { day: 31, month: 4 }, 'day'],
    ['29 February in another year', { day: 29, month: 2 }, 'day'],
    ['month 13', { month: 13 }, 'month'],
    ['text for a month', { month: 'July' }, 'month'],
    ['a year that is too short', { year: 90 }, 'year'],
    ['a date in the future', { year: 2026 }, 'year'],
  ])('%s', async (_, input, field) => {
    const { body } = await send('post', '/birthdays', {
      ...valid,
      ...input,
    }).expect(400);
    expect(body).toMatchObject({ fields: [{ field }] });
  });

  it('a change that makes the saved date wrong', async () => {
    const { id } = await create({ name: 'Ada', day: 29, month: 2 });
    await send('patch', `/birthdays/${id}`, { year: 1990 }).expect(400);
    await send('patch', `/birthdays/${id}`, { month: 4, day: 31 }).expect(400);
    await send('patch', `/birthdays/${id}`, { day: null }).expect(400);
    await send('patch', `/birthdays/${id}`, { year: 1992 }).expect(200);
  });

  it("another user's birthday, as if it did not exist", async () => {
    expect(await names()).toEqual([]);
    for (const id of [app.others.birthdays, UNKNOWN_ID]) {
      const path = `/birthdays/${id}`;
      await send('patch', path, { name: 'A' }).expect(404);
      await send('post', `${path}/archive`).expect(404);
      await send('post', `${path}/restore`).expect(404);
    }
  });

  it('a date that does not exist, in the database too', async () => {
    const data = { userId: app.ownerId, name: 'Ada', day: 30, month: 2 };
    await expect(app.prisma.birthday.create({ data })).rejects.toThrow();
  });
});
