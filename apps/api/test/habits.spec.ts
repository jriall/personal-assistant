import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Habit, HabitList } from '../src/habits/habit.dto.js';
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

const create = async (input: object = gym) =>
  (await send('post', '/habits', { id: randomUUID(), ...input }).expect(201))
    .body as Habit;
const change = async (id: string, input: object) =>
  (await send('patch', `/habits/${id}`, input).expect(200)).body as Habit;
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
