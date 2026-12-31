import type { Task } from '@personal-assistant/api-client';
import { expect, it } from 'vitest';
import {
  countMoreNext,
  dayAfter,
  divideDue,
  formatToday,
  greeting,
  labelDay,
  listBirthdaysToday,
  listComingUp,
  summariseDay,
} from './home';

const TODAY = '2026-12-30';
const YESTERDAY = '2026-12-29';
const TOMORROW = '2026-12-31';

const task = (dueDate: string | null, action: Task['action'] = 'next') =>
  ({ id: `${dueDate} ${action}`, dueDate, action }) as Task;
const tasks = (count: number, dueDate: string) =>
  Array.from({ length: count }, () => task(dueDate));

it.each([
  [0, 'Good morning, James'],
  [11, 'Good morning, James'],
  [12, 'Good afternoon, James'],
  [17, 'Good afternoon, James'],
  [18, 'Good evening, James'],
])('greets by first name at %i o’clock', (hour, expected) => {
  expect(greeting('James Smith', new Date(2026, 11, 30, hour))).toBe(expected);
});

it.each([null, undefined, ' '])('greets without a name: %j', (name) => {
  expect(greeting(name, new Date(2026, 11, 30, 9))).toBe('Good morning');
});

it('writes the day in full', () => {
  expect(formatToday(TODAY)).toBe('Wednesday 30 December');
});

it('divides tasks at today, however old the list is', () => {
  const list = [task(YESTERDAY), task(TODAY), task(TOMORROW)];
  expect(divideDue(list, TODAY)).toEqual({
    due: [list[0], list[1]],
    upcoming: [list[2]],
  });
  expect(divideDue(list, TOMORROW).upcoming).toEqual([]);
});

it.each([
  [0, 0, 'Nothing is due today.'],
  [1, 0, 'One thing is due today.'],
  [4, 1, 'Four things are due today, and one is late.'],
  [1, 2, 'One thing is due today, and two are late.'],
  [0, 1, 'Nothing is due today, but one thing is late.'],
  [0, 2, 'Nothing is due today, but two things are late.'],
  [11, 0, '11 things are due today.'],
])('summarises %i due today and %i late', (dueToday, late, expected) => {
  const due = [...tasks(late, YESTERDAY), ...tasks(dueToday, TODAY)];
  expect(summariseDay(due, 0, TODAY)).toBe(expected);
});

it('counts the rest of Next', () => {
  const due = [
    task(TODAY, 'next'),
    task(TODAY, 'scheduled'),
    task(TODAY, 'waiting'),
  ];
  expect(countMoreNext(8, due)).toBe(6);
  // The two lists can have been loaded at different times.
  expect(countMoreNext(1, due)).toBe(0);
});

it('says when everything is done', () => {
  expect(summariseDay([], 1, TODAY)).toBe(
    'That’s everything for today. You finished one thing.',
  );
  expect(summariseDay(tasks(1, TODAY), 3, TODAY)).toBe(
    'One thing is due today.',
  );
});

it('finds the next day at the end of a year', () => {
  expect(dayAfter('2026-12-31')).toBe('2027-01-01');
});

const birthday = (name: string, nextDate: string, nextAge: number | null) => ({
  id: name,
  name,
  nextDate,
  nextAge,
});

it.each([
  [TODAY, 'Today'],
  [TOMORROW, 'Tomorrow'],
  ['2027-01-05', 'Tuesday'],
  ['2027-01-06', 'Wed 6 Jan'],
])('names %s %s', (date, expected) => {
  expect(labelDay(date, TODAY)).toBe(expected);
});

it('lists the birthdays that are today', () => {
  const birthdays = [
    birthday('Past', YESTERDAY, 30),
    birthday('Sam', TODAY, null),
    birthday('Newborn', TODAY, 0),
    birthday('Ada', TODAY, 36),
    birthday('Alex', TOMORROW, 34),
  ];
  expect(listBirthdaysToday(birthdays, TODAY).map(({ text }) => text)).toEqual([
    'Sam’s birthday',
    'Newborn’s birthday',
    'Ada turns 36',
  ]);
});

it('lists what is tomorrow and the day after, if anything is', () => {
  const days = listComingUp(
    [task(TOMORROW), task('2027-01-01'), task('2027-01-02')],
    [
      birthday('Past', YESTERDAY, 30),
      birthday('Sam', TODAY, null),
      birthday('Alex', '2027-01-01', 34),
      birthday('Later', '2027-01-02', 40),
    ],
    TODAY,
  );
  expect(
    days.map(({ label, birthdays, tasks }) => [
      label,
      birthdays.map(({ text }) => text),
      tasks.length,
    ]),
  ).toEqual([
    ['Tomorrow', [], 1],
    ['Friday', ['Alex turns 34'], 1],
  ]);
  expect(listComingUp([task('2027-01-02')], [], TODAY)).toEqual([]);
});

it('lists calendar events on the days that they start', () => {
  const event = (title: string, date: string) => ({
    id: title,
    date,
    time: 'All day',
    title,
    until: null,
    isOwn: true,
  });
  const days = listComingUp([task(TOMORROW)], [], TODAY, [
    event('Holiday', TOMORROW),
    event('Swimming', '2027-01-01'),
    event('Later', '2027-01-02'),
  ]);
  expect(
    days.map(({ label, events, tasks }) => [
      label,
      events.map(({ title }) => title),
      tasks.length,
    ]),
  ).toEqual([
    ['Tomorrow', ['Holiday'], 1],
    ['Friday', ['Swimming'], 0],
  ]);
});

it('mentions the daily habits that are left', () => {
  const due = [{ dueDate: '2026-12-30' }];
  const summarise = (
    tasks: typeof due,
    doneCount: number,
    left: number | null,
  ) => summariseDay(tasks, doneCount, '2026-12-30', left);
  expect(summarise(due, 0, 2)).toBe(
    'One thing is due today. Two daily habits are left.',
  );
  // It is not everything for today yet.
  expect(summarise([], 3, 1)).toBe(
    'Your tasks for today are done. One daily habit is left.',
  );
  expect(summarise([], 3, 0)).toContain('That’s everything for today.');
  // Some may be left when they could not be loaded.
  expect(summarise([], 3, null)).toBe('Your tasks for today are done.');
  expect(summarise(due, 3, null)).toBe('One thing is due today.');
});
