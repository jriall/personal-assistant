import { expect, it } from 'vitest';
import {
  birthdaySoon,
  birthdayToday,
  describeBirthday,
  isDue,
} from './birthday-notifications.js';

it.each([
  ['a month before', '2027-05-03', '2027-04-03', true],
  ['the day before that', '2027-05-03', '2027-04-02', false],
  ['the day before', '2027-05-03', '2027-05-02', true],
  ['on the day', '2027-05-03', '2027-05-03', false],
  ['over New Year', '2027-01-15', '2026-12-15', true],
  ['before that, over New Year', '2027-01-15', '2026-12-14', false],
  ['31 March', '2027-03-31', '2027-02-28', true],
  ['31 March, the day before', '2027-03-31', '2027-02-27', false],
  ['31 March, in a leap year', '2028-03-31', '2028-02-29', true],
  ['31 March, a day early in a leap year', '2028-03-31', '2028-02-28', false],
  ['31 May, after 30 days in April', '2027-05-31', '2027-04-30', true],
  ['29 February, moved to the 28th', '2027-02-28', '2027-01-28', true],
])('gives notice from a month before: %s', (_, date, today, expected) => {
  expect(isDue(date, 1, today)).toBe(expected);
});

it('is due only on the day when it looks no months ahead', () => {
  const days = ['2027-05-02', '2027-05-03', '2027-05-04'];
  expect(days.map((today) => isDue('2027-05-03', 0, today))).toEqual([
    false,
    true,
    false,
  ]);
});

it.each([
  [
    '2027-04-03',
    'Ada is turning 38 in 30 days, on 3 May',
    'Ada’s birthday is in 30 days, on 3 May',
  ],
  [
    '2027-05-01',
    'Ada is turning 38 in 2 days, on 3 May',
    'Ada’s birthday is in 2 days, on 3 May',
  ],
  [
    '2027-05-02',
    'Ada is turning 38 tomorrow, on 3 May',
    'Ada’s birthday is tomorrow, on 3 May',
  ],
  ['2027-05-03', 'Ada turns 38 today', 'It’s Ada’s birthday today'],
  ['2027-05-04', 'Ada turned 38 on 3 May', 'Ada’s birthday was on 3 May'],
  ['2027-12-31', 'Ada turned 38 on 3 May', 'Ada’s birthday was on 3 May'],
  [
    '2028-01-01',
    'Ada turned 38 on 3 May 2027',
    'Ada’s birthday was on 3 May 2027',
  ],
])('says when it is, read on %s', (today, withAge, withoutAge) => {
  const birthday = { name: 'Ada', date: '2027-05-03' };
  expect(describeBirthday({ ...birthday, age: 38 }, today)).toBe(withAge);
  expect(describeBirthday({ ...birthday, age: null }, today)).toBe(withoutAge);
});

it('leaves out the year before a birthday in the next one', () => {
  const birthday = { name: 'Ada', date: '2027-01-02', age: 38 };
  expect(describeBirthday(birthday, '2026-12-31')).toBe(
    'Ada is turning 38 in 2 days, on 2 January',
  );
});

it('only suggests a gift in advance, with a different emoji', () => {
  const data = { birthdayId: 'id', name: 'Ada', date: '2027-05-03', age: null };
  const text = 'It’s Ada’s birthday today';
  const item = { type: 'birthday', id: 'id' };
  expect(birthdaySoon.describe(data, data.date)).toEqual({
    emoji: '🎁',
    text,
    item,
    taskTitle: 'Buy a gift for Ada',
  });
  expect(birthdayToday.describe(data, data.date)).toEqual({
    emoji: '🎂',
    text,
    item,
  });
});

it.each([null, {}, { birthdayId: 'id', name: 'Ada', date: 'soon', age: 1 }])(
  'refuses facts that it cannot read: %j',
  (data) => {
    expect(() => birthdayToday.describe(data, '2027-05-03')).toThrow();
  },
);
