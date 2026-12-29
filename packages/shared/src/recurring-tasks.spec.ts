import type { Schedule } from '@personal-assistant/api-client';
import { describe, expect, it } from 'vitest';
import {
  describeActiveRepeats,
  daysAway,
  describeDate,
  describeDates,
  describeFollowing,
  describeSchedule,
  upcomingDue,
  upcomingDate,
} from './recurring-tasks';

const schedule = (
  every: number,
  unit: Schedule['unit'],
  startsOn = '2027-01-27',
): Schedule => ({ repeatFrom: 'schedule', every, unit, startsOn });

describe('describeSchedule', () => {
  it.each([
    [schedule(1, 'day'), 'Every day'],
    [schedule(10, 'day'), 'Every 10 days'],
    [schedule(1, 'week'), 'Every week on Wednesday'],
    [schedule(2, 'week'), 'Every 2 weeks on Wednesday'],
    [schedule(1, 'month'), 'Every month on the 27th'],
    [schedule(3, 'month', '2027-01-01'), 'Every 3 months on the 1st'],
    [schedule(1, 'month', '2027-01-02'), 'Every month on the 2nd'],
    [schedule(1, 'month', '2027-01-03'), 'Every month on the 3rd'],
    [schedule(1, 'month', '2027-01-11'), 'Every month on the 11th'],
    [schedule(1, 'month', '2027-01-12'), 'Every month on the 12th'],
    [schedule(1, 'month', '2027-01-13'), 'Every month on the 13th'],
    [schedule(1, 'month', '2027-01-21'), 'Every month on the 21st'],
    [schedule(1, 'month', '2027-01-22'), 'Every month on the 22nd'],
    [schedule(1, 'month', '2027-01-23'), 'Every month on the 23rd'],
    [schedule(1, 'month', '2027-01-28'), 'Every month on the 28th'],
    [
      schedule(1, 'month', '2027-01-31'),
      'Every month on the 31st, or the last day',
    ],
    [schedule(1, 'year'), 'Every year on 27 January'],
    [schedule(2, 'year'), 'Every 2 years on 27 January'],
  ])('%o', (pattern, expected) => {
    expect(describeSchedule(pattern)).toBe(expected);
  });

  it('leaves out the first date when it counts from finishing', () => {
    const pattern = schedule(1, 'week');
    expect(describeSchedule({ ...pattern, repeatFrom: 'completion' })).toBe(
      '1 week after I finish',
    );
    expect(
      describeSchedule({ ...pattern, repeatFrom: 'completion', every: 3 }),
    ).toBe('3 weeks after I finish');
  });
});

it.each([
  ['2027-02-11', 'today'],
  ['2027-02-12', 'tomorrow'],
  ['2027-02-10', 'yesterday'],
  ['2027-02-27', 'in 16 days'],
  ['2027-02-08', '3 days ago'],
  // The clocks change in between.
  ['2027-04-11', 'in 59 days'],
])('says how far away %s is', (date, expected) => {
  expect(daysAway(date, '2027-02-11')).toBe(expected);
});

it('shows the year only when it is not the current one', () => {
  expect(describeDate('2027-02-27', '2027-02-11')).toBe('27 Feb, in 16 days');
  expect(describeDate('2028-01-01', '2027-12-31')).toBe('1 Jan 2028, tomorrow');
  expect(
    describeDates(['2027-07-27', '2027-10-27', '2028-01-27'], '2027-02-11'),
  ).toBe('Next: 27 Jul, 27 Oct, 27 Jan 2028');
});

it('uses the scheduled date when there is no due date', () => {
  const snoozed = { dueDate: '2027-01-30', scheduledOn: '2027-01-27' };
  const undated = { ...snoozed, dueDate: null };
  expect(upcomingDate(snoozed)).toBe('2027-01-30');
  expect(upcomingDate(undated)).toBe('2027-01-27');
  expect(upcomingDue(snoozed, '2027-01-29').urgency).toBeNull();
  expect(upcomingDue(snoozed, '2027-01-30').urgency).toBe('today');
  expect(upcomingDue(undated, '2027-01-29').urgency).toBe('overdue');
});

it('says what follows a task that has been finished', () => {
  const upcoming = {
    dueDate: '2027-02-27',
    scheduledOn: '2027-02-27',
    isCloseToLast: false,
  };
  const currentDate = '2027-02-11';
  expect(describeFollowing({ upcoming, archivedAt: null }, currentDate)).toBe(
    'Next: 27 Feb, in 16 days',
  );
  expect(
    describeFollowing(
      { upcoming: { ...upcoming, isCloseToLast: true }, archivedAt: null },
      '2027-02-26',
    ),
  ).toBe('Next: 27 Feb, tomorrow. That is soon after this one.');
  expect(
    describeFollowing({
      upcoming: null,
      archivedAt: '2027-02-01T09:00:00.000Z',
    }),
  ).toBe('That was the last one.');
  // Paused.
  expect(
    describeFollowing({ upcoming: null, archivedAt: null }),
  ).toBeUndefined();
});

it.each([
  [0, undefined],
  [1, '1 recurring task still adds tasks to it.'],
  [2, '2 recurring tasks still add tasks to it.'],
])('says that %i still add tasks', (count, expected) => {
  expect(describeActiveRepeats(count)).toBe(expected);
});
