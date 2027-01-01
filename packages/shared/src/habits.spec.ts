import type {
  Habit,
  HabitDay,
  HabitResult,
} from '@personal-assistant/api-client';
import { describe, expect, it } from 'vitest';
import {
  changeAmount,
  changedHabitParts,
  countDailyLeft,
  describeConsistency,
  describeHabitDay,
  describeHabitToday,
  describeMet,
  describePress,
  describeResult,
  describeSpan,
  describeTarget,
  describeWeek,
  finishesHabitDay,
  formatShare,
  formatShortAmount,
  groupHabits,
  levelOf,
  monthOf,
  parseAmount,
  previewHabit,
  previewHabitChange,
  readHabitInput,
  summariseHabits,
  toHabitInput,
  weekOf,
} from './habits';

const result: HabitResult = {
  period: 'week',
  startsOn: '2026-12-28',
  endsOn: '2027-01-03',
  amount: 1,
  target: 3,
  share: 1 / 3,
  state: 'open',
};
const habit: Habit = {
  id: '1',
  name: 'Swim',
  reason: null,
  unit: null,
  step: 1,
  targetAmount: 3,
  targetPeriod: 'week',
  startedOn: '2026-10-01',
  pausedOn: null,
  progress: {
    date: '2026-12-30',
    todayAmount: 0,
    nextAmount: 1,
    current: result,
    daysLeft: 5,
    isNeededToday: false,
    streak: 4,
    bestStreak: 6,
    consistency: 0.8,
    total: 30,
  },
  archivedAt: null,
  createdAt: '2026-10-01T09:00:00.000Z',
  updatedAt: '2026-10-01T09:00:00.000Z',
};
const litres = { unit: 'litres', step: 0.25, targetAmount: 2 };
const daily: Habit = {
  ...habit,
  name: 'Read',
  targetPeriod: 'day',
  targetAmount: 1,
  progress: {
    ...habit.progress,
    current: { ...result, period: 'day', state: 'met', share: 1 },
  },
};

it.each([
  [1, 'day', null, 'Every day'],
  [1, 'month', null, 'Once a month'],
  [2, 'day', null, 'Twice a day'],
  [3, 'week', null, '3 times a week'],
  [2.5, 'day', 'litres', '2.5 litres a day'],
] as const)('describes a target of %s a %s', (amount, period, unit, text) => {
  expect(
    describeTarget({ targetAmount: amount, targetPeriod: period, unit }),
  ).toBe(text);
});

it('only calls what is complete 100%', () => {
  expect([null, 0, 0.826, 0.999, 1].map(formatShare)).toEqual([
    '—',
    '0%',
    '83%',
    '99%',
    '100%',
  ]);
  expect([0, 0.1, 0.5, 0.8, 1].map(levelOf)).toEqual([0, 1, 2, 3, 4]);
});

it('shortens large amounts, which have little room', () => {
  expect(
    [0.25, 850, 1234, 12_000, 999_990, 1_000_000].map(formatShortAmount),
  ).toEqual(['0.25', '850', '1.23K', '12K', '1M', '1M']);
});

it('steps an amount that is being typed, but not below 0', () => {
  expect(changeAmount('0.1', 0.2)).toBe('0.3');
  expect(changeAmount('', 5)).toBe('5');
  expect(changeAmount('2', -5)).toBe('0');
});

describe('a week', () => {
  it('shows the current period, or how long it has been paused', () => {
    expect(describeWeek(habit, [], true)).toEqual({
      text: '1 of 3 this week',
      share: 1 / 3,
    });
    expect(
      describeWeek({ ...habit, pausedOn: '2026-12-21' }, [], true),
    ).toEqual({ text: 'Since 21 Dec', share: 0 });
  });

  it('counts the days that were met of an earlier one', () => {
    const day = (state: HabitResult['state']): HabitResult => ({
      ...result,
      period: 'day',
      state,
    });
    expect(
      describeWeek(daily, [day('met'), day('missed'), day('skipped')], false),
    ).toEqual({ text: '1 of 2 days', share: 0.5 });
    expect(describeWeek(daily, [day('skipped')], false).text).toBe('Paused');
    expect(describeWeek(daily, [], false).text).toBe('—');
  });

  it('shows the total of an earlier week or month', () => {
    const last = { ...result, amount: 1.5, target: 2 };
    const water = { ...habit, ...litres };
    expect(describeWeek(water, [last], false).text).toBe('1.5 of 2 litres');
    expect(
      describeWeek(
        habit,
        [{ ...last, period: 'month', startsOn: '2026-11-01' }],
        false,
      ).text,
    ).toBe('1.5 of 2 in Nov');
  });

  it('does not show an earlier week that was paused as missed', () => {
    const paused = { ...result, amount: 0, share: 0 };
    expect(
      describeWeek(habit, [{ ...paused, state: 'skipped' }], false).text,
    ).toBe('0 of 3, not counted');
    expect(
      describeWeek(habit, [{ ...paused, state: 'missed' }], false).text,
    ).toBe('0 of 3');
  });

  it('starts on Monday', () => {
    expect(weekOf('2027-01-03')).toEqual(weekOf('2026-12-28'));
    expect(weekOf('2026-12-30', -1)[0]).toBe('2026-12-21');
    expect(weekOf('2026-12-30')[6]).toBe('2027-01-03');
  });
});

describe('a day', () => {
  const day: HabitDay = {
    date: '2026-12-29',
    amount: 0,
    share: 0,
    nextAmount: 1,
    isPaused: false,
    canRecord: true,
  };
  const describeDay = (changes: Partial<HabitDay>, of = habit, target = 1) =>
    describeHabitDay({ ...day, ...changes }, of, [
      { ...result, period: 'day', startsOn: '2026-12-29', target },
    ]).split(': ')[1];

  it('says what was recorded', () => {
    expect(describeHabitDay(day, habit, [])).toBe(
      'Tuesday 29 December: nothing',
    );
    expect(describeDay({ amount: 1 })).toBe('done');
    expect(describeDay({ amount: 2 })).toBe('done 2 times');
    expect(describeDay({ amount: 1 }, daily, 2)).toBe('1 of 2');
    const water = { ...daily, ...litres };
    expect(describeDay({ amount: 0.5 }, water, 2)).toBe('0.5 of 2 litres');
    expect(
      describeHabitDay({ ...day, amount: 5 }, { ...habit, unit: 'km' }, []),
    ).toBe('Tuesday 29 December: 5 km');
  });

  it('says why there is nothing', () => {
    expect(describeDay({ isPaused: true })).toBe('paused');
    expect(describeDay({ canRecord: false })).toBe('before it started');
    expect(
      describeHabitDay(
        { ...day, date: '2026-12-31', canRecord: false },
        habit,
        [],
      ),
    ).toBe('Thursday 31 December: not yet');
  });
});

it('says what a press does', () => {
  expect(describePress(habit)).toBe('Mark done today');
  expect(describePress({ ...daily, targetAmount: 2 })).toBe('Add one');
  expect(describePress({ ...daily, ...litres })).toBe('Add 0.25 litres');
  const progress = { ...habit.progress, nextAmount: 0 };
  expect(describePress({ ...habit, progress })).toBe('Undo today');
});

it.each([
  ['day', 0, 2, false],
  ['day', 2, 3, true],
  ['day', 3, 4, false],
  ['day', 3, 0, false],
  ['week', 0, 1, true],
  ['week', 1, 2, false],
  ['month', 1, 0, false],
] as const)(
  'knows what finishes a habit for the day: a %s, from %d to %d',
  (targetPeriod, from, amount, isFinished) => {
    expect(
      finishesHabitDay({ targetAmount: 3, targetPeriod }, { from, amount }),
    ).toBe(isFinished);
  },
);

it('mentions a streak once it is longer than one', () => {
  expect(describeMet(habit)).toBe('Swim: target met, 4 weeks in a row');
  const progress = { ...habit.progress, streak: 1 };
  expect(describeMet({ ...habit, progress })).toBe('Swim: target met');
});

it('summarises and groups habits, with paused ones apart', () => {
  const paused = { ...daily, id: '3', pausedOn: '2026-12-21' };
  expect(
    groupHabits([habit, daily, paused]).map(({ title, habits }) => [
      title,
      habits.length,
    ]),
  ).toEqual([
    ['Every day', 1],
    ['Every week', 1],
    ['Paused', 1],
  ]);
  expect(summariseHabits([habit, daily, paused])).toBe(
    '1 of 2 targets met so far. Your longest daily streak is Read, at 4 days.',
  );
  expect(summariseHabits([habit])).toBe('0 of 1 target met so far.');
  expect(summariseHabits([paused])).toBe('All of your habits are paused.');
});

describe('the form', () => {
  it.each([
    ['2', 2],
    [' 0.25 ', 0.25],
    ['.5', 0.5],
    ['0', 0],
    ['', undefined],
    ['.', undefined],
    ['1.234', undefined],
    ['-1', undefined],
    ['1e3', undefined],
    ['1000001', undefined],
    ['7,5', 7.5],
    // Could be a thousand, so it is not taken for 1.
    ['1,000', undefined],
  ])('reads %j as %s', (text, amount) => {
    expect(parseAmount(text)).toBe(amount);
  });

  it('needs a name, a target and a unit for an amount', () => {
    const input = { ...toHabitInput(), name: ' Swim ' };
    expect(readHabitInput(input)).toEqual({
      name: 'Swim',
      reason: null,
      unit: null,
      targetAmount: 1,
      targetPeriod: 'day',
    });
    expect(readHabitInput({ ...input, name: ' ' })).toBeUndefined();
    expect(readHabitInput({ ...input, target: '0' })).toBeUndefined();
    expect(readHabitInput({ ...input, target: '1.5' })).toBeUndefined();
    const amount = { ...input, isAmount: true, target: '1.5' };
    expect(readHabitInput(amount)).toBeUndefined();
    expect(readHabitInput({ ...amount, unit: 'km', step: '' })).toBeUndefined();
    expect(readHabitInput({ ...amount, unit: 'km' })).toMatchObject({
      unit: 'km',
      step: 1,
      targetAmount: 1.5,
    });
  });

  it('starts from a saved habit', () => {
    const water = { ...habit, ...litres };
    expect(readHabitInput(toHabitInput(water))).toEqual({
      name: 'Swim',
      reason: null,
      targetPeriod: 'week',
      ...litres,
    });
  });

  it('explains the target', () => {
    const input = toHabitInput();
    expect(previewHabit(input)).toBe(
      'Every day. Your streak counts days in a row.',
    );
    expect(previewHabit({ ...input, target: '3', period: 'week' })).toBe(
      '3 times a week. Any days will do. Your streak counts weeks in a row.',
    );
    expect(previewHabit({ ...input, target: '' })).toBe('Choose a target.');
    expect(previewHabit({ ...input, isAmount: true })).toBe(
      'Choose a target, its unit and what each press adds.',
    );
  });
});

describe('editing a habit', () => {
  const water = { ...habit, ...litres };

  it('sends only what changed', () => {
    const input = toHabitInput(water);
    expect(changedHabitParts(water, input)).toEqual({});
    expect(
      changedHabitParts(water, { ...input, unit: 'l', reason: ' Health ' }),
    ).toEqual({ unit: 'l', reason: 'Health' });
    expect(
      changedHabitParts(habit, { ...toHabitInput(habit), target: '4' }),
    ).toEqual({ targetAmount: 4 });
    expect(changedHabitParts(water, { ...input, name: '' })).toBeUndefined();
  });

  it('explains when a new target counts', () => {
    const input = toHabitInput(habit);
    expect(previewHabitChange(habit, input)).toContain('3 times a week.');
    expect(previewHabitChange(habit, { ...input, target: '4' })).toBe(
      'The new target counts from this week, and your past results stay as they are.',
    );
    expect(previewHabitChange(habit, { ...input, period: 'month' })).toBe(
      'This counts from today and starts a new streak, in months. Your past results stay as they are.',
    );
  });
});

it('describes a result in a chart', () => {
  expect(describeResult(result, habit)).toEqual({
    value: '1 of 3',
    label: 'Week of 28 Dec, so far',
  });
  const earlier = { ...result, startsOn: '2026-11-01' };
  expect(
    describeResult({ ...earlier, period: 'month', state: 'missed' }, habit)
      .label,
  ).toBe('November 2026');
  expect(
    describeResult({ ...earlier, period: 'day', state: 'skipped' }, habit)
      .label,
  ).toBe('Sunday 1 November, not counted');
});

it('lists the dates of a month', () => {
  expect(monthOf('2026-12-30')).toHaveLength(31);
  expect(monthOf('2026-12-31', 10)).toHaveLength(28);
  expect(monthOf('2026-12-31', 1)[0]).toBe('2026-11-01');
});

describe('the history', () => {
  it.each([
    [
      0.84,
      0.8,
      'consistent over the last year, up 4 points on the year before',
    ],
    [
      0.8,
      0.81,
      'consistent over the last year, down 1 point on the year before',
    ],
    [0.8, 0.8, 'consistent over the last year, the same as the year before'],
    [0.8, null, 'consistent over the last year'],
  ])('compares %s with %s', (consistency, previousConsistency, text) => {
    expect(
      describeConsistency({ consistency, previousConsistency }, 'year'),
    ).toBe(text);
  });

  it('says when nothing counts yet', () => {
    expect(
      describeConsistency(
        { consistency: null, previousConsistency: null },
        'year',
      ),
    ).toContain('Nothing counts yet.');
  });

  it('describes a week or month', () => {
    const span = {
      startsOn: '2026-12-28',
      endsOn: '2027-01-03',
      share: 0.5,
      isCurrent: true,
      isPaused: false,
    };
    const past = { ...span, isCurrent: false };
    expect(describeSpan(span, habit)).toBe('Week of 28 Dec: 50% so far');
    expect(describeSpan(past, { targetPeriod: 'month' })).toBe(
      'December 2026: 50%',
    );
    expect(describeSpan({ ...past, share: null }, habit)).toBe(
      'Week of 28 Dec: not counted',
    );
    expect(describeSpan({ ...past, share: null, isPaused: true }, habit)).toBe(
      'Week of 28 Dec: paused',
    );
  });
});

describe('the homepage', () => {
  const describeToday = (
    progress: Partial<Habit['progress']>,
    changes: Partial<Habit> = {},
  ) =>
    describeHabitToday({
      ...habit,
      ...changes,
      progress: { ...habit.progress, ...progress },
    });

  it('only notes what is running out of time', () => {
    expect(describeToday({})).toEqual({
      isDoneToday: false,
      isUrgent: false,
      note: null,
      progress: '1 of 3 this week',
      spokenProgress: '1 of 3 this week',
    });
    expect(describeToday({ daysLeft: 2 }).note).toBe('2 days left');
    expect(describeToday({ daysLeft: 2, isNeededToday: true })).toMatchObject({
      isUrgent: true,
      note: 'Needed today',
    });
    const met = { ...result, state: 'met' as const };
    expect(describeToday({ daysLeft: 1, current: met })).toMatchObject({
      isDoneToday: true,
      note: null,
    });
    expect(describeToday({ todayAmount: 1 }).isDoneToday).toBe(true);
  });

  it('leaves today out of the days left once it is done today', () => {
    const noteFor = (daysLeft: number) =>
      describeToday({ todayAmount: 1, daysLeft }).note;
    expect(noteFor(3)).toBe('2 days left');
    expect(noteFor(2)).toBe('1 day left');
    expect(noteFor(1)).toBeNull();
  });

  it('is not done today after part of an amount', () => {
    expect(
      describeToday({ todayAmount: 0.5, daysLeft: 1 }, litres),
    ).toMatchObject({ isDoneToday: false, note: '1 day left' });
  });

  it('does not count what is only done once', () => {
    const once = { targetAmount: 1 };
    expect(describeToday({}, once).progress).toBe('Once this week');
    const current = { ...daily.progress.current, state: 'open' as const };
    expect(describeToday({ current }, once).progress).toBeNull();
  });

  it('only says to a screen reader that what is done once is done', () => {
    const current = { ...result, state: 'met' as const };
    const done = { progress: null, spokenProgress: 'Done' };
    expect(describeHabitToday(daily)).toMatchObject(done);
    expect(describeToday({ current }, { targetAmount: 1 })).toMatchObject(done);
  });

  it('counts the daily habits that are left', () => {
    const left = {
      ...daily,
      progress: { ...habit.progress, current: { ...result, period: 'day' } },
    } as Habit;
    expect(
      countDailyLeft([habit, daily, left, { ...left, pausedOn: '2026-12-21' }]),
    ).toBe(1);
  });
});
