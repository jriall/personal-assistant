import { describe, expect, it } from 'vitest';
import {
  findConsistency,
  findResults,
  findStreaks,
  totalOf,
  type HabitHistory,
} from './results.js';

// 27 January 2027 is a Wednesday, in the week from the 25th.
const TODAY = '2027-01-27';

const history = (
  targets: HabitHistory['targets'],
  amounts: Record<string, number> = {},
  pauses: HabitHistory['pauses'] = [],
): HabitHistory => ({
  targets,
  pauses,
  amounts: new Map(Object.entries(amounts)),
});

const daily = { startsOn: '2027-01-22', amount: 1, period: 'day' } as const;
const weekly = { startsOn: '2027-01-04', amount: 3, period: 'week' } as const;

/** The state of each result, the earliest first. */
const states = (given: HabitHistory) =>
  findResults(given, TODAY)
    .toReversed()
    .map(({ startsOn, state }) => `${startsOn.slice(5)} ${state}`);
const streaks = (given: HabitHistory) => {
  const { streak, bestStreak } = findStreaks(findResults(given, TODAY));
  return [streak, bestStreak];
};
const consistency = (given: HabitHistory) =>
  findConsistency(findResults(given, TODAY), '2026-11-05', TODAY);

describe('a daily habit', () => {
  const given = history([daily], {
    '2027-01-22': 1,
    '2027-01-23': 1,
    '2027-01-25': 1,
    '2027-01-26': 1,
  });

  it('is missed on days without anything, but not yet today', () => {
    expect(states(given)).toEqual([
      '01-22 met',
      '01-23 met',
      '01-24 missed',
      '01-25 met',
      '01-26 met',
      '01-27 open',
    ]);
    expect(streaks(given)).toEqual([2, 2]);
    expect(consistency(given)).toBe(4 / 5);
  });

  it('counts today once it is done', () => {
    const done = history([daily], {
      ...Object.fromEntries(given.amounts),
      [TODAY]: 1,
    });
    expect(streaks(done)).toEqual([3, 3]);
    expect(consistency(done)).toBe(5 / 6);
  });

  it('counts part of an amount towards consistency only', () => {
    const water = { ...daily, startsOn: '2027-01-26', amount: 2 };
    const given = history([water], { '2027-01-26': 1.5 });
    expect(streaks(given)).toEqual([0, 0]);
    expect(consistency(given)).toBe(0.75);
  });

  it('counts no more than the target', () => {
    const given = history([{ ...daily, startsOn: '2027-01-25' }], {
      '2027-01-25': 5,
    });
    expect(consistency(given)).toBe(0.5);
  });

  it('has no results to judge on its first day', () => {
    const given = history([{ ...daily, startsOn: TODAY }]);
    expect(states(given)).toEqual(['01-27 open']);
    expect(streaks(given)).toEqual([0, 0]);
    expect(consistency(given)).toBeNull();
  });
});

describe('a weekly habit', () => {
  it('counts any days of the week, from Monday', () => {
    const given = history([weekly], {
      '2027-01-04': 1,
      '2027-01-09': 1,
      '2027-01-10': 1,
      '2027-01-11': 2,
      '2027-01-18': 1,
      '2027-01-20': 2,
    });
    expect(states(given)).toEqual([
      '01-04 met',
      '01-11 missed',
      '01-18 met',
      '01-25 open',
    ]);
    expect(streaks(given)).toEqual([1, 1]);
  });

  it('skips the week that it began in, unless its target was met', () => {
    const began = [{ ...weekly, startsOn: '2027-01-15' }];
    const later = { '2027-01-18': 3 };
    expect(states(history(began, { '2027-01-16': 2, ...later }))).toEqual([
      '01-11 skipped',
      '01-18 met',
      '01-25 open',
    ]);
    expect(streaks(history(began, { '2027-01-16': 3, ...later }))).toEqual([
      2, 2,
    ]);
  });
});

it('judges months of different lengths', () => {
  const monthly = {
    startsOn: '2026-11-01',
    amount: 1,
    period: 'month',
  } as const;
  const given = history([monthly], { '2026-11-30': 1, '2026-12-31': 1 });
  expect(states(given)).toEqual(['11-01 met', '12-01 met', '01-01 open']);
  expect(streaks(given)).toEqual([2, 2]);
});

describe('a pause', () => {
  const done = { '2027-01-04': 3, '2027-01-18': 3 };
  const pause = { startsOn: '2027-01-13', resumedOn: '2027-01-14' };

  it('neither breaks a streak nor lowers consistency', () => {
    const given = history([weekly], done, [pause]);
    expect(states(given)).toEqual([
      '01-04 met',
      '01-11 skipped',
      '01-18 met',
      '01-25 open',
    ]);
    expect(streaks(given)).toEqual([2, 2]);
    expect(consistency(given)).toBe(1);
  });

  it('still counts a target that was met', () => {
    const given = history([weekly], { ...done, '2027-01-11': 3 }, [pause]);
    expect(streaks(given)).toEqual([3, 3]);
  });

  it('changes nothing once it has been undone', () => {
    const undone = { startsOn: '2027-01-13', resumedOn: '2027-01-13' };
    const given = history([weekly], done, [undone]);
    expect(states(given)).toContain('01-11 missed');
  });

  it('can end on the first day of a period without affecting it', () => {
    const given = history([weekly], done, [
      { startsOn: '2027-01-05', resumedOn: '2027-01-11' },
    ]);
    expect(states(given)).toContain('01-11 missed');
  });

  it('keeps a streak for as long as it lasts', () => {
    const given = history([daily], { '2027-01-22': 1, '2027-01-23': 1 }, [
      { startsOn: '2027-01-24', resumedOn: null },
    ]);
    expect(states(given).slice(2)).toEqual([
      '01-24 skipped',
      '01-25 skipped',
      '01-26 skipped',
      '01-27 open',
    ]);
    expect(streaks(given)).toEqual([2, 2]);
  });
});

describe('a new target', () => {
  it('does not change what was met before it', () => {
    const given = history(
      [weekly, { ...weekly, startsOn: '2027-01-18', amount: 4 }],
      { '2027-01-04': 3, '2027-01-11': 3, '2027-01-18': 3 },
    );
    expect(states(given)).toEqual([
      '01-04 met',
      '01-11 met',
      '01-18 missed',
      '01-25 open',
    ]);
  });

  it('restarts streaks for another period, but not consistency', () => {
    // Daily until Tuesday the 19th, then weekly from Wednesday.
    const given = history(
      [
        { ...daily, startsOn: '2027-01-16' },
        { ...weekly, startsOn: '2027-01-20' },
      ],
      {
        '2027-01-16': 1,
        '2027-01-18': 1,
        '2027-01-19': 1,
        '2027-01-21': 1,
        '2027-01-25': 3,
      },
    );
    expect(states(given)).toEqual([
      '01-16 met',
      '01-17 missed',
      '01-18 met',
      '01-19 met',
      // Monday and Tuesday count towards the week that it changed in.
      '01-18 met',
      '01-25 met',
    ]);
    expect(streaks(given)).toEqual([2, 2]);
    // 17 of 18 days, because a week counts for 7.
    expect(consistency(given)).toBeCloseTo(17 / 18);
  });

  it('skips the week that a daily target cut short', () => {
    const given = history([weekly, { ...daily, startsOn: '2027-01-20' }], {
      '2027-01-04': 3,
      '2027-01-11': 3,
      '2027-01-18': 1,
      '2027-01-20': 5,
    });
    expect(states(given).slice(0, 4)).toEqual([
      '01-04 met',
      '01-11 met',
      '01-18 skipped',
      '01-20 met',
    ]);
  });

  it('carries on a streak if the period was changed back at once', () => {
    const given = history([weekly, { ...weekly, startsOn: TODAY }], {
      '2027-01-11': 3,
      '2027-01-18': 3,
    });
    expect(streaks(given)).toEqual([2, 2]);
  });
});

it('adds fractions without errors', () => {
  const run = { startsOn: '2027-01-25', amount: 0.3, period: 'week' } as const;
  const given = history([run], { '2027-01-25': 0.1, '2027-01-26': 0.2 });
  expect(states(given)).toEqual(['01-25 met']);
  expect(totalOf(given)).toBe(0.3);
});
