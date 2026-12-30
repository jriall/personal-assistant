import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Habit, HabitList } from '../src/habits/habit.dto.js';
import type {
  HabitDaysList,
  HabitHistory,
  HabitsHistory,
} from '../src/habits/habit-results.dto.js';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

const app = useSignedInApp();
const { send } = app;

/** Changes what day it is, without signing anyone out. */
async function travelTo(date: string) {
  const now = new Date(date.includes('T') ? date : `${date}T12:00:00Z`);
  vi.useFakeTimers({ now, toFake: ['Date'] });
  await app.prisma.session.updateMany({
    data: { expiresAt: new Date('2030-01-01') },
  });
}

// A Wednesday.
beforeEach(() => travelTo('2027-01-27'));

// Everything that changed must also be in the events.
afterEach(async () => {
  vi.useRealTimers();
  const mismatches = await app.prisma.$queryRaw`
    SELECT m.* FROM event_mismatches m
    JOIN item_states i ON i.item_id = m.item_id
    WHERE i.user_id = ${app.ownerId}::uuid`;
  expect(mismatches).toEqual([]);
});

const gym = { name: 'Go to the gym', targetAmount: 3, targetPeriod: 'week' };
const water = {
  name: 'Drink water',
  unit: 'litres',
  step: 0.25,
  targetAmount: 2,
  targetPeriod: 'day',
};

async function create(input: object = gym) {
  // Time stands still otherwise, and habits are listed in the order of creation.
  vi.advanceTimersByTime(1000);
  const { body } = await send('post', '/habits', {
    id: randomUUID(),
    ...input,
  }).expect(201);
  return body as Habit;
}
const change = async (id: string, input: object) =>
  (await send('patch', `/habits/${id}`, input).expect(200)).body as Habit;
const setDay = async (id: string, date: string, amount: number) =>
  (await send('put', `/habits/${id}/days/${date}`, { amount }).expect(200))
    .body as Habit;
type Action = 'pause' | 'resume' | 'archive' | 'restore';
const act = async (id: string, action: Action) =>
  (await send('post', `/habits/${id}/${action}`).expect(200)).body as Habit;
const names = async (query = '') =>
  (
    (await send('get', `/habits${query}`).expect(200)).body as HabitList
  ).items.map(({ name }) => name);

const findTargets = async (habitId: string) =>
  (
    await app.prisma.habitTarget.findMany({
      where: { habitId },
      orderBy: { startsOn: 'asc' },
    })
  ).map(({ startsOn, amount, period }) => [
    startsOn.toISOString().slice(0, 10),
    amount.toNumber(),
    period,
  ]);
const findPauses = async (habitId: string) =>
  (
    await app.prisma.habitPause.findMany({
      where: { habitId },
      orderBy: { startsOn: 'asc' },
    })
  ).map(({ reason, startsOn, resumedOn }) => [
    reason,
    startsOn.toISOString().slice(0, 10),
    resumedOn && resumedOn.toISOString().slice(0, 10),
  ]);
const findEvents = async () =>
  (await app.prisma.event.findMany({ orderBy: { id: 'asc' } })).map(
    ({ name, data }) => ({ name, ...(data as object) }),
  );

it('creates a habit that counts times, and one with an amount', async () => {
  const habit = await create({ ...gym, name: ' Go to the gym ' });
  expect(habit).toEqual({
    id: expect.any(String) as string,
    name: 'Go to the gym',
    reason: null,
    unit: null,
    step: 1,
    targetAmount: 3,
    targetPeriod: 'week',
    startedOn: '2027-01-27',
    pausedOn: null,
    progress: {
      date: '2027-01-27',
      todayAmount: 0,
      nextAmount: 1,
      current: {
        period: 'week',
        startsOn: '2027-01-25',
        endsOn: '2027-01-31',
        amount: 0,
        target: 3,
        share: 0,
        state: 'open',
      },
      daysLeft: 5,
      isNeededToday: false,
      streak: 0,
      bestStreak: 0,
      consistency: null,
      total: 0,
    },
    archivedAt: null,
    createdAt: expect.any(String) as string,
    updatedAt: expect.any(String) as string,
  });
  expect(await create({ ...water, reason: 'Fewer headaches' })).toMatchObject({
    reason: 'Fewer headaches',
    unit: 'litres',
    step: 0.25,
    targetAmount: 2,
  });
  expect((await send('get', `/habits/${habit.id}`).expect(200)).body).toEqual(
    habit,
  );
});

it("starts on the user's own date", async () => {
  // Already the 2nd in London.
  await travelTo('2027-07-01T23:30:00Z');
  expect(await create()).toMatchObject({ startedOn: '2027-07-02' });
});

it('creates only one when the same request is sent again', async () => {
  const id = randomUUID();
  const attempts = await Promise.all([
    create({ id, ...gym }),
    create({ id, ...gym }),
  ]);
  expect(attempts[0]).toEqual(attempts[1]);
  await change(id, { name: 'Swim' });
  expect(await create({ id, ...gym })).toMatchObject({ name: 'Swim' });
  expect(await names()).toEqual(['Swim']);
  expect(await findEvents()).toMatchObject([
    { name: 'habit.created' },
    { name: 'habit.updated' },
  ]);
});

it('lists daily habits first, then weekly and monthly ones', async () => {
  await create({ ...gym, name: 'month', targetPeriod: 'month' });
  await create({ ...gym, name: 'week 1' });
  await create({ ...gym, name: 'day', targetPeriod: 'day' });
  await create({ ...gym, name: 'week 2' });
  expect(await names()).toEqual(['day', 'week 1', 'week 2', 'month']);
});

it('changes only the fields that are sent', async () => {
  const { id } = await create({ ...water, reason: 'Fewer headaches' });
  expect(await change(id, { unit: 'l', step: 0.5 })).toMatchObject({
    name: 'Drink water',
    reason: 'Fewer headaches',
    unit: 'l',
    step: 0.5,
    targetAmount: 2,
  });
  expect(await change(id, { reason: null })).toMatchObject({ reason: null });
});

describe('a new target', () => {
  it('leaves the old one for past weeks', async () => {
    const { id } = await create();
    await travelTo('2027-02-10');
    expect(await change(id, { targetAmount: 4 })).toMatchObject({
      targetAmount: 4,
      startedOn: '2027-01-27',
    });
    await change(id, { targetAmount: 5 });
    expect(await findTargets(id)).toEqual([
      ['2027-01-27', 3, 'week'],
      ['2027-02-08', 5, 'week'],
    ]);
  });

  it('counts from today for another period, and can be undone', async () => {
    const { id } = await create();
    await travelTo('2027-02-10');
    const daily = { targetAmount: 1, targetPeriod: 'day' };
    expect(await change(id, daily)).toMatchObject(daily);
    expect(await findTargets(id)).toEqual([
      ['2027-01-27', 3, 'week'],
      ['2027-02-10', 1, 'day'],
    ]);
    await change(id, { targetAmount: 3, targetPeriod: 'week' });
    expect(await findTargets(id)).toEqual([
      ['2027-01-27', 3, 'week'],
      ['2027-02-10', 3, 'week'],
    ]);
  });

  it('is recorded, without what the user wrote', async () => {
    const { id } = await create({ ...water, reason: 'Zanzibar' });
    await change(id, { targetAmount: 2.5, name: 'Drink water' });
    await change(id, { targetAmount: 2.5 });
    const events = await findEvents();
    const state = {
      nameLength: 11,
      reasonLength: 8,
      unitLength: 6,
      step: 0.25,
      targetAmount: 2,
      targetPeriod: 'day',
      targetStartsOn: '2027-01-27',
      pausedOn: null,
      archivedAt: null,
      createdAt: expect.any(String) as string,
    };
    expect(events).toEqual([
      { name: 'habit.created', state },
      {
        name: 'habit.updated',
        changes: { targetAmount: { from: 2, to: 2.5 } },
        state: { ...state, targetAmount: 2.5 },
      },
    ]);
  });
});

describe('pausing', () => {
  it('lasts until the day it is resumed', async () => {
    const { id } = await create();
    expect(await act(id, 'pause')).toMatchObject({ pausedOn: '2027-01-27' });
    await travelTo('2027-01-30');
    expect(await act(id, 'pause')).toMatchObject({ pausedOn: '2027-01-27' });
    expect(await names('?view=active')).toEqual(['Go to the gym']);
    expect(await act(id, 'resume')).toMatchObject({ pausedOn: null });
    await act(id, 'resume');
    expect(await findPauses(id)).toEqual([
      ['paused', '2027-01-27', '2027-01-30'],
    ]);
    expect(await findEvents()).toMatchObject([
      { name: 'habit.created' },
      {
        name: 'habit.paused',
        changes: { pausedOn: { from: null, to: '2027-01-27' } },
      },
      {
        name: 'habit.resumed',
        changes: { pausedOn: { from: '2027-01-27', to: null } },
      },
    ]);
  });

  it('can be undone on the same day, and so can resuming', async () => {
    const { id } = await create();
    await act(id, 'pause');
    await act(id, 'resume');
    expect(await findPauses(id)).toEqual([
      ['paused', '2027-01-27', '2027-01-27'],
    ]);
    await act(id, 'pause');
    await travelTo('2027-02-10');
    await act(id, 'resume');
    expect(await act(id, 'pause')).toMatchObject({ pausedOn: '2027-01-27' });
    expect(await findPauses(id)).toEqual([['paused', '2027-01-27', null]]);
  });

  it('starts another pause on a later day', async () => {
    const { id } = await create();
    await act(id, 'pause');
    await travelTo('2027-01-28');
    await act(id, 'resume');
    await travelTo('2027-01-29');
    expect(await act(id, 'pause')).toMatchObject({ pausedOn: '2027-01-29' });
    expect(await findPauses(id)).toEqual([
      ['paused', '2027-01-27', '2027-01-28'],
      ['paused', '2027-01-29', null],
    ]);
  });
});

describe('archiving', () => {
  it('counts as paused until it is restored', async () => {
    const { id } = await create();
    const { archivedAt } = await act(id, 'archive');
    expect(archivedAt).not.toBeNull();
    expect((await act(id, 'archive')).archivedAt).toBe(archivedAt);
    expect(await names('?view=active')).toEqual([]);
    expect(await names('?view=archived')).toEqual(['Go to the gym']);
    await travelTo('2027-02-10');
    expect(await act(id, 'restore')).toMatchObject({
      archivedAt: null,
      pausedOn: null,
    });
    await act(id, 'restore');
    expect(await findPauses(id)).toEqual([
      ['archived', '2027-01-27', '2027-02-10'],
    ]);
    expect(await findEvents()).toMatchObject([
      { name: 'habit.created' },
      { name: 'habit.archived' },
      { name: 'habit.restored' },
    ]);
  });

  it('keeps a pause that it had already', async () => {
    const { id } = await create();
    await act(id, 'pause');
    await act(id, 'archive');
    await send('post', `/habits/${id}/resume`).expect(409);
    await send('post', `/habits/${id}/pause`).expect(409);
    expect(await act(id, 'restore')).toMatchObject({ pausedOn: '2027-01-27' });
  });
});

describe('recording a day', () => {
  it('sets its total, and says what that did', async () => {
    const { id } = await create(water);
    expect((await setDay(id, '2027-01-27', 1.75)).progress).toMatchObject({
      todayAmount: 1.75,
      nextAmount: 2,
      streak: 0,
      current: { amount: 1.75, share: 0.875, state: 'open' },
    });
    const done = await setDay(id, '2027-01-27', 2);
    expect(done.progress).toMatchObject({
      todayAmount: 2,
      // Pressing again starts the day afresh.
      nextAmount: 0,
      streak: 1,
      bestStreak: 1,
      consistency: 1,
      total: 2,
      current: { state: 'met' },
    });
    expect((await setDay(id, '2027-01-27', 0)).progress).toMatchObject({
      todayAmount: 0,
      streak: 0,
      consistency: null,
    });
  });

  it('is recorded once, however often it is sent', async () => {
    const { id } = await create(water);
    await Promise.all([
      setDay(id, '2027-01-27', 1),
      setDay(id, '2027-01-27', 1),
    ]);
    await setDay(id, '2027-01-27', 0);
    await setDay(id, '2027-01-27', 0);
    const [, created, updated, ...rest] = await findEvents();
    const state = {
      habitId: id,
      date: '2027-01-27',
      amount: 1,
      createdAt: expect.any(String) as string,
    };
    expect(created).toEqual({ name: 'habit_day.created', state });
    expect(updated).toEqual({
      name: 'habit_day.updated',
      changes: { amount: { from: 1, to: 0 } },
      state: { ...state, amount: 0 },
    });
    expect(rest).toEqual([]);
  });

  it('leaves nothing behind when there was nothing to undo', async () => {
    const { id } = await create();
    await setDay(id, '2027-01-27', 0);
    expect(await findEvents()).toHaveLength(1);
  });

  it('can fill in an earlier day, which mends a streak', async () => {
    const { id } = await create({
      ...gym,
      targetAmount: 1,
      targetPeriod: 'day',
    });
    await setDay(id, '2027-01-27', 1);
    await travelTo('2027-01-29');
    expect((await setDay(id, '2027-01-29', 1)).progress.streak).toBe(1);
    expect((await setDay(id, '2027-01-28', 1)).progress).toMatchObject({
      streak: 3,
      todayAmount: 1,
    });
  });

  it('is refused while the habit is archived', async () => {
    const { id } = await create();
    await act(id, 'archive');
    const path = `/habits/${id}/days/2027-01-27`;
    await send('put', path, { amount: 1 }).expect(409);
    await act(id, 'restore');
    expect((await setDay(id, '2027-01-27', 1)).progress.total).toBe(1);
  });

  it("uses the user's own date", async () => {
    const { id } = await create();
    // Already the 2nd in London.
    await travelTo('2027-07-01T23:30:00Z');
    const { progress } = await setDay(id, '2027-07-02', 1);
    expect(progress).toMatchObject({ date: '2027-07-02', todayAmount: 1 });
  });

  it.each([
    ['tomorrow', '2027-01-28', 1, 'date'],
    ['the day before it started', '2027-01-26', 1, 'date'],
    ['a day that does not exist', '2027-02-30', 1, 'date'],
    ['part of a time', '2027-01-27', 0.5, 'amount'],
    ['less than nothing', '2027-01-27', -1, 'amount'],
  ])('refuses %s', async (_, date, amount, field) => {
    const { id } = await create();
    const path = `/habits/${id}/days/${date}`;
    const { body } = await send('put', path, { amount }).expect(400);
    expect(body).toMatchObject({ fields: [{ field }] });
  });
});

it('says when something is needed today to meet a target', async () => {
  const { id } = await create();
  const isNeeded = async () =>
    ((await send('get', `/habits/${id}`).expect(200)).body as Habit).progress
      .isNeededToday;
  // Three are left to do on Friday, Saturday and Sunday.
  await travelTo('2027-01-28');
  expect(await isNeeded()).toBe(false);
  await travelTo('2027-01-29');
  expect(await isNeeded()).toBe(true);
  await setDay(id, '2027-01-29', 1);
  expect(await isNeeded()).toBe(false);
  await travelTo('2027-01-30');
  expect(await isNeeded()).toBe(true);
  await act(id, 'pause');
  expect(await isNeeded()).toBe(false);
});

it('keeps a streak through a pause and the archive', async () => {
  const { id } = await create({ ...gym, targetAmount: 1, targetPeriod: 'day' });
  await setDay(id, '2027-01-27', 1);
  await travelTo('2027-01-28');
  await act(id, 'pause');
  await travelTo('2027-01-30');
  await act(id, 'resume');
  await setDay(id, '2027-01-30', 1);
  await travelTo('2027-01-31');
  await act(id, 'archive');
  await travelTo('2027-03-01');
  expect((await act(id, 'restore')).progress).toMatchObject({
    streak: 2,
    consistency: 1,
  });
  await travelTo('2027-03-02');
  const { body } = await send('get', `/habits/${id}`).expect(200);
  expect((body as Habit).progress.streak).toBe(0);
});

describe('the days of a range', () => {
  const query = '?from=2027-01-25&to=2027-01-31';

  it('are listed for every active habit', async () => {
    const { id } = await create();
    const daily = await create(water);
    const archived = await create();
    await act(archived.id, 'archive');
    await setDay(id, '2027-01-27', 1);
    await setDay(daily.id, '2027-01-27', 0.5);
    await travelTo('2027-01-28');
    await act(daily.id, 'pause');

    const { body } = await send('get', `/habits/days${query}`).expect(200);
    const { items } = body as HabitDaysList;
    expect(items.map(({ habitId }) => habitId)).toEqual([daily.id, id]);
    const [first, second] = items;
    const day = {
      amount: 0,
      share: 0,
      nextAmount: 1,
      isPaused: false,
      canRecord: false,
    };
    expect(second?.days).toEqual([
      { date: '2027-01-25', ...day },
      { date: '2027-01-26', ...day },
      {
        date: '2027-01-27',
        ...day,
        amount: 1,
        share: 1,
        nextAmount: 0,
        canRecord: true,
      },
      { date: '2027-01-28', ...day, canRecord: true },
      { date: '2027-01-29', ...day },
      { date: '2027-01-30', ...day },
      { date: '2027-01-31', ...day },
    ]);
    expect(second?.results).toMatchObject([
      { startsOn: '2027-01-25', amount: 1, target: 3, state: 'open' },
    ]);
    expect(first?.days.slice(2, 4)).toMatchObject([
      { amount: 0.5, share: 0.25, nextAmount: 0.75, isPaused: false },
      { isPaused: true, canRecord: true },
    ]);
    expect(first?.results).toMatchObject([
      { startsOn: '2027-01-27', state: 'missed' },
      { startsOn: '2027-01-28', state: 'open' },
    ]);
    const { body: one } = await send(
      'get',
      `/habits/${id}/days${query}`,
    ).expect(200);
    expect(one).toEqual(second);
  });

  it.each([
    '',
    '?from=2027-01-25',
    '?from=2027-01-25&to=2027-01-24',
    '?from=2027-01-01&to=2027-04-03',
  ])('cannot be %s', async (range) => {
    await send('get', `/habits/days${range}`).expect(400);
  });
});

it('returns the results for the chart of one habit', async () => {
  const { id } = await create();
  await setDay(id, '2027-01-27', 1);
  await travelTo('2027-05-05');
  const { body } = await send('get', `/habits/${id}/history`).expect(200);
  const { results } = body as HabitHistory;
  expect(results).toHaveLength(12);
  expect(results.at(-1)).toMatchObject({ startsOn: '2027-05-03' });
  expect(results[0]).toMatchObject({ startsOn: '2027-02-15', share: 0 });
});

describe('the history of all habits', () => {
  const getHistory = async (query = '') =>
    (await send('get', `/habits/history${query}`).expect(200))
      .body as HabitsHistory;

  it('is empty without any', async () => {
    const history = await getHistory();
    expect(history).toMatchObject({ consistency: null, habits: [] });
    expect(history.weeks).toHaveLength(12);
  });

  it('averages them, and compares that with the time before', async () => {
    const weekly = await create({ ...gym, targetAmount: 2 });
    const monthly = await create({ ...gym, targetPeriod: 'month' });
    // Both are for the week or month that they started in.
    await setDay(weekly.id, '2027-01-27', 2);
    await setDay(monthly.id, '2027-01-27', 3);
    await travelTo('2027-02-10');
    await setDay(weekly.id, '2027-02-03', 1);
    await act(weekly.id, 'pause');

    const history = await getHistory('?weeks=2');
    expect(history).toMatchObject({
      // From 28 January: only the week of 1 February, which was half done.
      consistency: 0.5,
      previousConsistency: 1,
      weeks: [
        { startsOn: '2027-01-25', consistency: 1 },
        { startsOn: '2027-02-01', consistency: 0.5 },
      ],
    });
    expect(history.habits).toEqual([
      {
        habitId: weekly.id,
        consistency: 0.5,
        spans: [
          {
            startsOn: '2027-02-01',
            endsOn: '2027-02-07',
            share: 0.5,
            isCurrent: false,
            isPaused: false,
          },
          {
            startsOn: '2027-02-08',
            endsOn: '2027-02-14',
            // Not 0, because a pause keeps it from counting.
            share: null,
            isCurrent: true,
            isPaused: true,
          },
        ],
      },
      {
        habitId: monthly.id,
        consistency: null,
        spans: [
          {
            startsOn: '2027-02-01',
            endsOn: '2027-02-28',
            share: 0,
            isCurrent: true,
            isPaused: false,
          },
        ],
      },
    ]);
  });

  it.each([0, 53, 'all'])('cannot be for %s weeks', async (weeks) => {
    await send('get', `/habits/history?weeks=${weeks}`).expect(400);
  });
});

describe('refuses', () => {
  it.each([
    ['no name', { name: ' ' }, 'name'],
    ['an ID that is not one', { id: '1' }, 'id'],
    ['an empty unit', { unit: ' ' }, 'unit'],
    ['a target of 0', { targetAmount: 0 }, 'targetAmount'],
    ['part of a time', { targetAmount: 1.5 }, 'targetAmount'],
    [
      'three decimal places',
      { unit: 'km', targetAmount: 1.555 },
      'targetAmount',
    ],
    ['another period', { targetPeriod: 'year' }, 'targetPeriod'],
    ['a step without a unit', { step: 2 }, 'step'],
  ])('%s', async (_, input, field) => {
    const { body } = await send('post', '/habits', {
      id: randomUUID(),
      ...gym,
      ...input,
    }).expect(400);
    expect(body).toMatchObject({ fields: [{ field }] });
  });

  it('counting something else than before', async () => {
    const { id } = await create();
    const path = `/habits/${id}`;
    await send('patch', path, { unit: 'km' }).expect(400);
    await send('patch', path, { step: 2 }).expect(400);
    await send('patch', path, { targetAmount: 1.5 }).expect(400);
    const { id: other } = await create(water);
    await send('patch', `/habits/${other}`, { unit: null }).expect(400);
  });

  it("another user's habit, as if it did not exist", async () => {
    expect(await names()).toEqual([]);
    for (const id of [app.others.habits, UNKNOWN_ID]) {
      const path = `/habits/${id}`;
      await send('get', path).expect(404);
      await send('patch', path, { name: 'A' }).expect(404);
      await send('get', `${path}/history`).expect(404);
      await send('get', `${path}/days?from=2027-01-01&to=2027-01-02`).expect(
        404,
      );
      await send('put', `${path}/days/2027-01-27`, { amount: 1 }).expect(404);
      for (const action of ['pause', 'resume', 'archive', 'restore']) {
        await send('post', `${path}/${action}`).expect(404);
      }
    }
    const id = app.others.habits;
    await send('post', '/habits', { id, ...gym }).expect(409);
  });
});

describe('the database refuses', () => {
  const time = new Date('2027-01-27');

  it('impossible amounts and dates', async () => {
    const { id: habitId } = await create();
    const { habit, habitTarget, habitDay, habitPause } = app.prisma;
    await expect(
      habit.update({ where: { id: habitId }, data: { step: 2 } }),
    ).rejects.toThrow('habits_step_1_without_unit');
    await expect(
      habitTarget.create({
        data: { habitId, startsOn: new Date(0), amount: 0, period: 'day' },
      }),
    ).rejects.toThrow('habit_targets_amount_above_0');
    await expect(
      habitDay.create({ data: { habitId, date: time, amount: -1 } }),
    ).rejects.toThrow('habit_days_amount_from_0');
    await expect(
      habitPause.create({
        data: {
          habitId,
          reason: 'paused',
          startsOn: time,
          resumedOn: new Date(0),
        },
      }),
    ).rejects.toThrow('habit_pauses_resumed_after_start');
  });

  it('two open pauses for the same reason', async () => {
    const { id: habitId } = await create();
    await act(habitId, 'pause');
    const data = { habitId, reason: 'paused', startsOn: time } as const;
    await expect(app.prisma.habitPause.create({ data })).rejects.toMatchObject({
      code: 'P2002',
    });
  });
});
