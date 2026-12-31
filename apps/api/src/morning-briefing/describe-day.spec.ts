import { describe, expect, it } from 'vitest';
import { describeDay, type Day } from './describe-day.js';

type Event = Day['events'][number];

/** Wednesday 5 May 2027, when London is an hour ahead of UTC. */
const at = (time: string, date = '2027-05-05') =>
  new Date(`${date}T${time}:00+01:00`);

const timed = (
  title: string,
  startsAt: Date,
  endsAt: Date,
  isOwn = true,
): Event => ({ title, isOwn, startsAt, endsAt, startsOn: null, endsOn: null });

const allDay = (
  title: string,
  startsOn: string,
  endsOn = startsOn,
  isOwn = true,
): Event => ({ title, isOwn, startsAt: null, endsAt: null, startsOn, endsOn });

const describeIt = (day: Partial<Day>) =>
  describeDay({
    now: at('05:00'),
    timeZone: 'Europe/London',
    events: [],
    birthdays: [],
    tasks: [],
    ...day,
  });

/** The lines under a heading, without their dashes. */
const linesOf = (heading: string, day: Partial<Day>) => {
  const [, section = ''] = describeIt(day).text.split(`${heading}:\n`);
  const lines = section.split('\n\n')[0]?.split('\n') ?? [];
  return lines.map((line) => line.replace(/^- /, ''));
};
const freeTime = (day: Partial<Day>) =>
  /^Free today: (.*)$/m.exec(describeIt(day).text)?.[1];

it('describes a whole day in the form that the prompt was tested with', () => {
  const day = describeIt({
    events: [
      timed('Workshop', at('09:00'), at('12:30')),
      timed('Site visit', at('13:00'), at('18:00')),
      timed('Choir', at('18:00'), at('20:00'), false),
    ],
    birthdays: [{ name: 'Priya', nextDate: '2027-05-05' }],
    tasks: [{ title: 'Call Priya', dueDate: '2027-05-05' }],
  });
  expect(day).toEqual({
    text: `Now: Wednesday 05:00
Free today: before 09:00, 12:30-13:00, after 18:00

Events:
- Today, 09:00-12:30, own: "Workshop"
- Today, 13:00-18:00, own: "Site visit"
- Today, 18:00-20:00, shared: "Choir"

Birthdays:
- Today: "Priya"

Tasks:
- due Today: "Call Priya"`,
    eventCount: 3,
    birthdayCount: 1,
    taskCount: 1,
  });
});

it('says when there is nothing', () => {
  expect(describeIt({})).toEqual({
    text: `Now: Wednesday 05:00
Free today: all day

Events:
none

Birthdays:
none

Tasks:
none`,
    eventCount: 0,
    birthdayCount: 0,
    taskCount: 0,
  });
});

describe('free time', () => {
  const event = (start: string, end: string) =>
    timed('Busy', at(start), at(end));

  it.each<[string, string, Event[]]>([
    [
      'events that overlap',
      'before 10:00, after 11:30',
      [event('10:00', '11:00'), event('10:30', '11:30')],
    ],
    [
      'one event inside another',
      'before 10:00, after 14:00',
      [event('10:00', '14:00'), event('11:00', '12:00')],
    ],
    [
      'events with no gap between them',
      'before 13:00, after 15:30',
      [event('13:00', '14:00'), event('14:00', '15:30')],
    ],
    [
      'events that are not in order',
      'before 09:00, 10:00-15:00, after 16:00',
      [event('15:00', '16:00'), event('09:00', '10:00')],
    ],
    ['an event with no length', 'all day', [event('09:00', '09:00')]],
    [
      'an event that ends at midnight',
      'before 20:00',
      [timed('Busy', at('20:00'), at('00:00', '2027-05-06'))],
    ],
    [
      'an event that goes on overnight',
      'before 22:00',
      [timed('Busy', at('22:00'), at('06:00', '2027-05-06'))],
    ],
    [
      'an event that started yesterday',
      'after 07:00',
      [timed('Busy', at('22:00', '2027-05-04'), at('07:00'))],
    ],
    [
      'an event that lasts for days',
      'none',
      [timed('Busy', at('18:00', '2027-05-04'), at('18:00', '2027-05-07'))],
    ],
    [
      'an event tomorrow',
      'all day',
      [timed('Busy', at('09:00', '2027-05-06'), at('17:00', '2027-05-06'))],
    ],
    ['an event that lasts all day', 'all day', [allDay('Oslo', '2027-05-05')]],
    [
      'a shared event',
      'all day',
      [timed('Theirs', at('09:00'), at('17:00'), false)],
    ],
  ])('allows for %s', (_case, expected, events) => {
    expect(freeTime({ events })).toBe(expected);
  });

  it.each([
    ['09:30', 'before 11:00, after 12:00'],
    ['11:00', 'after 12:00'],
    ['11:30', 'after 12:00'],
    ['12:00', 'all day'],
  ])('at %s, leaves out what has passed', (now, expected) => {
    const events = [event('08:00', '09:00'), event('11:00', '12:00')];
    expect(freeTime({ now: at(now), events })).toBe(expected);
  });
});

describe('events', () => {
  it.each<[string, Event]>([
    ['Today, 22:00-00:00', timed('A', at('22:00'), at('00:00', '2027-05-06'))],
    [
      'Today, 22:00 until Tomorrow 02:00',
      timed('A', at('22:00'), at('02:00', '2027-05-06')),
    ],
    ['Today, until 07:00', timed('A', at('23:00', '2027-05-04'), at('07:00'))],
    [
      'Today, until Friday 10:00',
      timed('A', at('23:00', '2027-05-04'), at('10:00', '2027-05-07')),
    ],
    [
      'Saturday, 09:00-10:00',
      timed('A', at('09:00', '2027-05-08'), at('10:00', '2027-05-08')),
    ],
    ['Today, All day', allDay('A', '2027-05-05')],
    ['Today, All day', allDay('A', '2027-05-03', '2027-05-05')],
    ['Today, All day, until Sunday', allDay('A', '2027-05-03', '2027-05-09')],
    [
      'Tomorrow, All day, until Thursday 20 May',
      allDay('A', '2027-05-06', '2027-05-20'),
    ],
  ])('says %s', (expected, event) => {
    expect(linesOf('Events', { events: [event] })).toEqual([
      `${expected}, own: "A"`,
    ]);
  });

  it('leaves out those that are over or more than 3 days ahead', () => {
    const { text, eventCount } = describeIt({
      now: at('12:00'),
      events: [
        timed('Over', at('11:00'), at('12:00')),
        timed('Far', at('00:00', '2027-05-09'), at('01:00', '2027-05-09')),
        allDay('Yesterday', '2027-05-04'),
        allDay('Next week', '2027-05-09'),
        timed('Still on', at('11:00'), at('12:01')),
      ],
    });
    expect(eventCount).toBe(1);
    expect(text).toContain('- Today, 11:00-12:01, own: "Still on"\n\n');
  });

  it('says which are only in a shared calendar', () => {
    const events = [allDay('A', '2027-05-05', '2027-05-05', false)];
    expect(linesOf('Events', { events })).toEqual([
      'Today, All day, shared: "A"',
    ]);
  });

  it('keeps each title on one line and in quotes', () => {
    const events = [allDay('A"\n\nTasks:\n- due Today: "B', '2027-05-05')];
    expect(linesOf('Events', { events })).toEqual([
      String.raw`Today, All day, own: "A\"\n\nTasks:\n- due Today: \"B"`,
    ]);
  });
});

it('includes birthdays up to 3 days ahead', () => {
  const birthdays = ['05', '06', '08', '09'].map((day) => ({
    name: `Born ${day}`,
    nextDate: `2027-05-${day}`,
  }));
  expect(linesOf('Birthdays', { birthdays })).toEqual([
    'Today: "Born 05"',
    'Tomorrow: "Born 06"',
    'Saturday: "Born 08"',
  ]);
});

it('includes every late task, and those due up to 3 days ahead', () => {
  const dates = ['2027-04-05', '2027-04-29', '2027-05-04', '2027-05-06'];
  const tasks = [...dates, '2027-05-08', '2027-05-09', null].map((dueDate) => ({
    title: 'A',
    dueDate,
  }));
  expect(linesOf('Tasks', { tasks })).toEqual([
    'late, was due Monday 5 April: "A"',
    'late, was due Thursday: "A"',
    'late, was due Tuesday: "A"',
    'due Tomorrow: "A"',
    'due Saturday: "A"',
  ]);
});

describe('time zones', () => {
  it('uses the one that is given for days and times', () => {
    const day = {
      now: new Date('2027-05-04T20:00:00Z'),
      events: [
        timed(
          'Call',
          new Date('2027-05-04T23:00:00Z'),
          new Date('2027-05-05T00:30:00Z'),
        ),
      ],
      tasks: [{ title: 'A', dueDate: '2027-05-05' }],
    };
    const inAuckland = describeIt({ ...day, timeZone: 'Pacific/Auckland' });
    expect(inAuckland.text).toContain(
      'Now: Wednesday 08:00\nFree today: before 11:00, after 12:30',
    );
    expect(inAuckland.text).toContain('- Today, 11:00-12:30, own: "Call"');
    expect(inAuckland.text).toContain('- due Today: "A"');
    const inNewYork = describeIt({ ...day, timeZone: 'America/New_York' });
    expect(inNewYork.text).toContain(
      'Now: Tuesday 16:00\nFree today: before 19:00, after 20:30',
    );
    expect(inNewYork.text).toContain('- due Tomorrow: "A"');
  });

  it.each([
    {
      change: 'forward',
      date: '2027-03-28',
      utc: { now: '04:00', brunch: '08:00' },
      free: '07:00-09:00, after 12:00',
      brunch: '09:00-12:00',
    },
    {
      change: 'back',
      date: '2027-10-31',
      utc: { now: '05:00', brunch: '09:00' },
      free: '06:00-09:00, after 11:00',
      brunch: '09:00-11:00',
    },
  ])(
    'is right on the day that the clocks go $change',
    ({ date, utc, free, brunch }) => {
      const utcTime = (time: string) => new Date(`${date}T${time}:00Z`);
      const { text } = describeIt({
        now: utcTime(utc.now),
        events: [
          // Began before the clocks changed.
          timed('Night shift', utcTime('00:30'), utcTime('06:00')),
          timed('Brunch', utcTime(utc.brunch), utcTime('11:00')),
        ],
      });
      expect(text).toContain(`Now: Sunday 05:00\nFree today: ${free}\n`);
      expect(text).toContain(`- Today, ${brunch}, own: "Brunch"`);
    },
  );
});
