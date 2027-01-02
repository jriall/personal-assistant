import { describe, expect, it } from 'vitest';
import { describeHabitsLeft, type RemindableHabit } from './habit-reminder.js';

const habit = ({
  period = 'day',
  state = 'open',
  todayAmount = 0,
  ...rest
}: Partial<
  Omit<RemindableHabit, 'progress'> &
    RemindableHabit['progress'] &
    RemindableHabit['progress']['current']
> = {}): RemindableHabit => ({
  archivedAt: null,
  pausedOn: null,
  unit: null,
  ...rest,
  progress: { current: { period, state }, todayAmount },
});

describe('describeHabitsLeft', () => {
  it.each([
    ['a daily habit', habit(), true],
    ['a daily amount', habit({ unit: 'pages' }), true],
    ['one that is met', habit({ state: 'met' }), false],
    ['one that is paused', habit({ pausedOn: '2027-05-01' }), false],
    ['one that is archived', habit({ archivedAt: new Date() }), false],
    ['a weekly habit', habit({ period: 'week' }), true],
    ['a monthly habit', habit({ period: 'month' }), true],
    [
      'a weekly habit that is met',
      habit({ period: 'week', state: 'met' }),
      false,
    ],
    [
      'a weekly habit that needs more days, but was done today',
      habit({ period: 'week', todayAmount: 1 }),
      false,
    ],
    [
      'a daily habit that was done once today, but needs more',
      habit({ todayAmount: 1 }),
      true,
    ],
    [
      'a weekly amount that was added to today, but needs more',
      habit({ period: 'week', unit: 'km', todayAmount: 5 }),
      true,
    ],
    ['a monthly amount', habit({ period: 'month', unit: 'km' }), true],
  ])('decides whether to count %s', (_, one, isCounted) => {
    expect(describeHabitsLeft([one])).toEqual(
      isCounted ? { title: '1 habit still to do', count: 1 } : null,
    );
  });

  it('counts several', () => {
    const habits = [habit(), habit({ state: 'met' }), habit()];
    expect(describeHabitsLeft(habits)).toEqual({
      title: '2 habits still to do',
      count: 2,
    });
  });

  it('says nothing without any habits', () => {
    expect(describeHabitsLeft([])).toBeNull();
  });
});
