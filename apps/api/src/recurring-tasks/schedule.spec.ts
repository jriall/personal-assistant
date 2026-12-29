import { describe, expect, it } from 'vitest';
import {
  dateAfterChange,
  datesFrom,
  isCloseToLast,
  nextDate,
  scheduledOnFor,
  suggestedDate,
  type Finished,
  type Schedule,
} from './schedule.js';

const monthly: Schedule = {
  repeatFrom: 'schedule',
  every: 1,
  unit: 'month',
  startsOn: '2027-01-27',
};
const weeklyAfterFinishing: Schedule = {
  repeatFrom: 'completion',
  every: 1,
  unit: 'week',
  startsOn: '2027-01-04',
};

const done = (
  scheduledOn: string,
  finishedOn: string,
  dueDate: string | null = scheduledOn,
): Finished => ({ scheduledOn, finishedOn, dueDate, isDone: true });
const skipped = (...dates: Parameters<typeof done>): Finished => ({
  ...done(...dates),
  isDone: false,
});
const unfinished = (
  scheduledOn: string,
  dueDate: string | null = scheduledOn,
) => ({ scheduledOn, dueDate });

describe('the next date on set dates', () => {
  it.each([
    ['early', done('2027-01-27', '2027-01-25'), '2027-02-27'],
    ['on the day', done('2027-01-27', '2027-01-27'), '2027-02-27'],
    ['late', done('2027-01-27', '2027-02-03'), '2027-02-27'],
    [
      'after snoozing',
      done('2027-01-27', '2027-01-30', '2027-01-30'),
      '2027-02-27',
    ],
    ['very late', done('2027-01-27', '2027-02-26'), '2027-02-27'],
    ['on the next date', done('2027-01-27', '2027-02-27'), '2027-03-27'],
    ['after missing one', done('2027-01-27', '2027-03-01'), '2027-03-27'],
    ['a month early', done('2027-02-27', '2027-01-20'), '2027-03-27'],
    ['by skipping it', skipped('2027-02-27', '2027-02-26'), '2027-03-27'],
  ])('when finished %s', (_, last, expected) => {
    expect(nextDate(monthly, last)).toBe(expected);
  });

  it('counts several months at a time', () => {
    const quarterly = { ...monthly, every: 3 };
    const last = done('2027-01-27', '2027-02-02');
    expect(nextDate(quarterly, last)).toBe('2027-04-27');
  });

  it('is the start if that has moved past the last one', () => {
    const later = { ...monthly, startsOn: '2027-06-01' };
    const last = done('2027-01-27', '2027-01-27');
    expect(nextDate(later, last)).toBe('2027-06-01');
  });
});

describe('the pattern', () => {
  it.each<[string, Partial<Schedule>, string[]]>([
    [
      'the 31st, in months that are shorter',
      { startsOn: '2027-01-31' },
      ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31'],
    ],
    [
      'the 31st, in a leap year',
      { startsOn: '2027-12-31' },
      ['2027-12-31', '2028-01-31', '2028-02-29', '2028-03-31'],
    ],
    [
      '29 February, in other years',
      { startsOn: '2028-02-29', unit: 'year' },
      ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29'],
    ],
    [
      'several months, across years',
      { startsOn: '2027-08-31', every: 6 },
      ['2027-08-31', '2028-02-29', '2028-08-31'],
    ],
    [
      'weeks, when the clocks change',
      { startsOn: '2027-03-21', unit: 'week' },
      ['2027-03-21', '2027-03-28', '2027-04-04'],
    ],
    [
      'days, across a leap day',
      { startsOn: '2028-02-28', unit: 'day' },
      ['2028-02-28', '2028-02-29', '2028-03-01'],
    ],
  ])('handles %s', (_, changes, expected) => {
    const schedule = { ...monthly, ...changes };
    expect(datesFrom(schedule, schedule.startsOn, expected.length)).toEqual(
      expected,
    );
  });

  it('has only one known date when it counts from finishing', () => {
    expect(datesFrom(weeklyAfterFinishing, '2027-01-04', 3)).toEqual([
      '2027-01-04',
    ]);
  });

  it('stops at the last date that can be saved', () => {
    const schedule = { ...monthly, every: 365, unit: 'year' as const };
    const last = done('9999-01-01', '9999-01-01');
    expect(nextDate(schedule, last)).toBe('9999-12-31');
    expect(nextDate(schedule, skipped('9999-12-31', '2027-01-01'))).toBe(
      '9999-12-31',
    );
    const daily = { ...monthly, unit: 'day' as const };
    expect(datesFrom(daily, '9999-12-30', 5)).toEqual([
      '9999-12-30',
      '9999-12-31',
    ]);
  });

  it('can start a very long time ago', () => {
    const daily = {
      ...monthly,
      unit: 'day' as const,
      startsOn: '0001-01-01',
    };
    const last = done('2027-01-27', '2027-01-27');
    expect(nextDate(daily, last)).toBe('2027-01-28');
    const yearly = { ...daily, unit: 'year' as const };
    expect(datesFrom(yearly, '0001-01-01', 2)).toEqual([
      '0001-01-01',
      '0002-01-01',
    ]);
  });
});

describe('the next date after finishing', () => {
  it.each([
    ['done late', done('2027-01-04', '2027-01-07'), '2027-01-14'],
    ['done early', done('2027-01-04', '2027-01-02'), '2027-01-09'],
    ['skipped early', skipped('2027-01-04', '2027-01-02'), '2027-01-11'],
    ['skipped late', skipped('2027-01-04', '2027-01-07'), '2027-01-14'],
    [
      'snoozed, then skipped',
      skipped('2027-01-04', '2027-01-05', '2027-01-25'),
      '2027-02-01',
    ],
    [
      'skipped without a due date',
      skipped('2027-01-04', '2027-01-02', null),
      '2027-01-11',
    ],
  ])('when it was %s', (_, last, expected) => {
    expect(nextDate(weeklyAfterFinishing, last)).toBe(expected);
  });

  it('uses the end of a shorter month', () => {
    const schedule = { ...weeklyAfterFinishing, unit: 'month' as const };
    const last = done('2027-01-31', '2027-01-31');
    expect(nextDate(schedule, last)).toBe('2027-02-28');
  });
});

describe('the date after changing the schedule', () => {
  const change = (
    after: Schedule,
    {
      before = monthly,
      last = null,
      current = unfinished('2027-07-27'),
      today = '2027-07-01',
    }: {
      before?: Schedule;
      last?: Finished | null;
      current?: ReturnType<typeof unfinished> | null;
      today?: string;
    },
  ) => dateAfterChange(before, after, last, current, today);

  it('is the first in the new pattern', () => {
    const after = { ...monthly, startsOn: '2027-01-15' };
    const last = done('2027-06-27', '2027-06-27');
    expect(change(after, { last })).toBe('2027-07-15');
  });

  it('is never before today on set dates', () => {
    const after = { ...monthly, startsOn: '2027-01-15' };
    const last = done('2027-06-27', '2027-06-27');
    expect(change(after, { last, today: '2027-07-20' })).toBe('2027-08-15');
    expect(change(after, {})).toBe('2027-07-15');
  });

  it.each([
    ['its due date', unfinished('2027-07-27')],
    ['its scheduled date', unfinished('2027-07-27', null)],
  ])('can be in the past if %s has come', (_, current) => {
    const after = { ...monthly, startsOn: '2027-01-15' };
    const last = done('2027-06-27', '2027-06-27');
    for (const today of ['2027-07-27', '2027-07-30']) {
      expect(change(after, { last, current, today })).toBe('2027-07-15');
    }
    const today = '2027-07-26';
    expect(change(after, { last, current, today })).toBe('2027-08-15');
  });

  it('is not in the past if it was snoozed until later', () => {
    const after = { ...monthly, startsOn: '2027-01-15' };
    const last = done('2027-06-27', '2027-06-27');
    const current = unfinished('2027-07-27', '2027-08-05');
    const today = '2027-07-30';
    expect(change(after, { last, current, today })).toBe('2027-08-15');
  });

  it('counts from the last finish, but is never before today', () => {
    const before = weeklyAfterFinishing;
    const after = { ...before, every: 2 };
    const last = done('2027-06-21', '2027-06-21');
    const current = unfinished('2027-07-10');
    const options = { before, last, current };
    expect(change(after, options)).toBe('2027-07-05');
    expect(change(after, { ...options, today: '2027-07-08' })).toBe(
      '2027-07-08',
    );
    expect(change(after, { ...options, today: '2027-07-10' })).toBe(
      '2027-07-05',
    );
  });

  it('uses a new first date only if it is after the last finish', () => {
    const before = weeklyAfterFinishing;
    const last = done('2027-06-28', '2027-06-28');
    const options = { before, last, current: unfinished('2027-07-05') };
    const startOn = (startsOn: string) =>
      change({ ...before, startsOn }, options);
    expect(startOn('2027-07-20')).toBe('2027-07-20');
    expect(startOn('2027-06-28')).toBe('2027-07-05');
    // The first date did not change, so it is not used again.
    const early = { ...options, last: done('2027-01-04', '2027-01-01') };
    expect(change({ ...before, every: 30 }, early)).toBe('2027-07-30');
  });

  it('is the first date if nothing has been finished', () => {
    const before = weeklyAfterFinishing;
    const after = { ...before, startsOn: '2027-07-09' };
    expect(change(after, { before })).toBe('2027-07-09');
  });
});

describe('starting again', () => {
  const last = done('2026-12-27', '2026-12-27');

  it.each([
    ['2027-01-20', '2027-01-27'],
    ['2027-01-27', '2027-01-27'],
    ['2027-02-05', '2027-02-27'],
  ])('on set dates suggests the first from %s', (today, expected) => {
    const current = unfinished('2027-01-27');
    const schedule = { ...monthly, startsOn: '2026-01-27' };
    expect(suggestedDate(schedule, last, current, today)).toBe(expected);
  });

  it('never suggests a set date that has been finished', () => {
    const early = done('2027-01-27', '2027-01-20');
    const suggested = suggestedDate(monthly, early, null, '2027-01-22');
    expect(suggested).toBe('2027-02-27');
  });

  it.each([
    ['its own date', unfinished('2027-02-01'), '2027-02-01'],
    ['its due date', unfinished('2027-02-01', '2027-02-09'), '2027-02-09'],
    ['today', unfinished('2027-01-11'), '2027-01-20'],
    ['the next date', null, '2027-01-22'],
  ])('after finishing suggests %s', (_, current, expected) => {
    const last = done('2027-01-11', '2027-01-15');
    const date = suggestedDate(
      weeklyAfterFinishing,
      last,
      current,
      '2027-01-20',
    );
    expect(date).toBe(expected);
  });

  it.each([
    ['a date in the pattern', '2027-03-27', '2027-03-27'],
    ['one after it', '2027-02-05', '2027-01-27'],
    ['one just before the next', '2027-02-26', '2027-01-27'],
    ['one before any that is allowed', '2027-01-05', '2027-01-27'],
  ])('uses the pattern date for %s', (_, chosen, expected) => {
    const schedule = { ...monthly, startsOn: '2026-01-27' };
    expect(scheduledOnFor(schedule, last, chosen)).toBe(expected);
  });

  it('uses the date itself after finishing', () => {
    const date = scheduledOnFor(weeklyAfterFinishing, last, '2027-02-05');
    expect(date).toBe('2027-02-05');
  });

  it('carries on from the pattern after resuming late', () => {
    const schedule = { ...monthly, startsOn: '2026-01-27' };
    const scheduledOn = scheduledOnFor(schedule, last, '2027-02-05');
    const next = nextDate(
      schedule,
      done(scheduledOn, '2027-02-05', '2027-02-05'),
    );
    expect(next).toBe('2027-02-27');
  });
});

describe('the warning that a date is close', () => {
  const current = unfinished('2027-02-27');

  it.each([
    ['very late', done('2027-01-27', '2027-02-26'), true],
    // 31 days apart, so it starts at 15 days before.
    ['more than half way', done('2027-01-27', '2027-02-12'), true],
    ['less than half way', done('2027-01-27', '2027-02-11'), false],
    ['on time', done('2027-01-27', '2027-01-27'), false],
    ['by skipping', skipped('2027-01-27', '2027-02-26'), false],
    ['never', null, false],
  ])('when the last one was finished %s', (_, last, expected) => {
    expect(isCloseToLast(monthly, last, current)).toBe(expected);
  });

  it('uses the due date, unless it has none', () => {
    const last = done('2027-01-27', '2027-02-26');
    const snoozed = unfinished('2027-02-27', '2027-03-20');
    expect(isCloseToLast(monthly, last, snoozed)).toBe(false);
    const undated = unfinished('2027-02-27', null);
    expect(isCloseToLast(monthly, last, undated)).toBe(true);
  });

  it.each([
    [13, false],
    [14, true],
  ])('with %i days between them', (every, expected) => {
    const schedule = { ...monthly, every, unit: 'day' as const };
    const [, scheduledOn = ''] = datesFrom(schedule, schedule.startsOn, 2);
    const last = done(schedule.startsOn, scheduledOn);
    const next = unfinished(scheduledOn);
    expect(isCloseToLast(schedule, last, next)).toBe(expected);
  });

  it('is never given when it counts from finishing', () => {
    const schedule = { ...monthly, repeatFrom: 'completion' as const };
    const last = done('2027-01-27', '2027-02-26');
    expect(isCloseToLast(schedule, last, current)).toBe(false);
  });

  it('works for a first date that was moved later', () => {
    const schedule = { ...monthly, startsOn: '2027-02-27' };
    const last = done('2027-01-27', '2027-02-26');
    expect(isCloseToLast(schedule, last, current)).toBe(true);
  });
});
