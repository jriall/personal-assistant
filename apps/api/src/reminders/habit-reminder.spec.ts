import { describe, expect, it } from 'vitest';
import { describeHabitsLeft, type RemindableHabit } from './habit-reminder.js';

const habit = ({
  period = 'day',
  state = 'open',
  daysLeft = 1,
  isNeededToday = false,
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
  progress: { current: { period, state }, daysLeft, isNeededToday },
});

describe('describeHabitsLeft', () => {
  it.each([
    ['a daily habit', habit(), true],
    ['a daily amount', habit({ unit: 'pages' }), true],
    ['one that is met', habit({ state: 'met' }), false],
    ['one that is paused', habit({ pausedOn: '2027-05-01' }), false],
    ['one that is archived', habit({ archivedAt: new Date() }), false],
    [
      'a weekly habit that needs today',
      habit({ period: 'week', daysLeft: 2, isNeededToday: true }),
      true,
    ],
    [
      'a weekly habit that can wait',
      habit({ period: 'week', daysLeft: 3 }),
      false,
    ],
    // Such as one done today that would have needed more days than are left.
    [
      'a weekly habit that today can no longer change',
      habit({ period: 'week', daysLeft: 1 }),
      false,
    ],
    [
      'a weekly amount on its last day',
      habit({ period: 'week', unit: 'km' }),
      true,
    ],
    [
      'a monthly amount before its last day',
      habit({ period: 'month', unit: 'km', daysLeft: 2 }),
      false,
    ],
  ])('decides whether to count %s', (_, one, isCounted) => {
    expect(describeHabitsLeft([one])).toEqual(
      isCounted ? { title: '1 habit left today', count: 1 } : null,
    );
  });

  it('counts several', () => {
    const habits = [habit(), habit({ state: 'met' }), habit()];
    expect(describeHabitsLeft(habits)).toEqual({
      title: '2 habits left today',
      count: 2,
    });
  });

  it('says nothing without any habits', () => {
    expect(describeHabitsLeft([])).toBeNull();
  });
});
