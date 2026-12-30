import type { CalendarEvent } from '@personal-assistant/api-client';
import { expect, it } from 'vitest';
import {
  calendarStaleTime,
  listEventsComingUp,
  listEventsToday,
} from './calendar';

const TODAY = '2026-12-30'; // a Wednesday
/** A time where the device is, whatever time zone the tests run in. */
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute);
const NOON = at(30, 12);

const event = (title: string, times: Partial<CalendarEvent>) => ({
  id: title,
  title,
  location: null,
  isOwn: true,
  startsAt: null,
  endsAt: null,
  startsOn: null,
  endsOn: null,
  ...times,
});
const timed = (title: string, start: Date, end: Date) =>
  event(title, { startsAt: start.toISOString(), endsAt: end.toISOString() });
const allDay = (title: string, startsOn: string, endsOn = startsOn) =>
  event(title, { startsOn, endsOn });

const today = (events: CalendarEvent[], now = NOON) =>
  listEventsToday(events, now).map(({ time, title, until }) =>
    [time, title, until].filter(Boolean).join(' '),
  );

it('lists what is on today, with what lasts all day first', () => {
  expect(
    today(
      [
        allDay('Yesterday', '2026-12-29'),
        timed('Choir', at(30, 18, 45), at(30, 20)),
        timed('Lunch', at(30, 13), at(30, 14)),
        allDay('Holiday', TODAY),
        timed('Tomorrow', at(31, 9), at(31, 10)),
        allDay('New year', '2027-01-01'),
      ],
      at(30, 7),
    ),
  ).toEqual(['All day Holiday', '13:00 Lunch', '18:45 Choir']);
});

it('leaves out an event once it is over', () => {
  const dentist = timed('Dentist', at(30, 11, 30), at(30, 12));
  expect(today([dentist], at(30, 11, 59))).toEqual(['11:30 Dentist']);
  expect(today([dentist], NOON)).toEqual([]);
  expect(today([allDay('Holiday', TODAY)], at(30, 23, 59))).toHaveLength(1);
});

it('says when an event that lasts several days ends', () => {
  const conference = timed('Conference', at(29, 9), at(31, 17));
  expect(today([conference], at(29, 8))).toEqual([
    '09:00 Conference until Thursday',
  ]);
  expect(today([conference])).toEqual(['All day Conference until tomorrow']);
  expect(today([conference], at(31, 8))).toEqual(['Until 17:00 Conference']);
  expect(today([allDay('Trip', '2026-12-28', '2027-01-06')])).toEqual([
    'All day Trip until Wed 6 Jan',
  ]);
  expect(today([allDay('Trip', '2026-12-28', TODAY)])).toEqual([
    'All day Trip',
  ]);
});

it('treats an event that goes past midnight as part of the evening', () => {
  const party = timed('Party', at(30, 21), at(31, 2));
  expect(today([party])).toEqual(['21:00 Party']);
  expect(today([party], at(31, 1))).toEqual(['Until 02:00 Party']);
  const show = timed('Show', at(30, 21), at(31, 0));
  expect(today([show])).toEqual(['21:00 Show']);
  expect(today([show], at(31, 0))).toEqual([]);
});

it('lists what starts on later days once each', () => {
  expect(
    listEventsComingUp(
      [
        allDay('Trip', '2026-12-28', '2027-01-06'),
        timed('Today', at(30, 18), at(30, 19)),
        timed('Dinner', at(31, 19), at(31, 22)),
        timed('Party', at(31, 23), at(32, 3)),
        allDay('Camping', '2026-12-31', '2027-01-02'),
        timed('Festival', at(32, 10), at(39, 18)),
      ],
      TODAY,
    ).map(({ date, time, title, until }) =>
      [date, time, title, until].filter(Boolean).join(' '),
    ),
  ).toEqual([
    '2026-12-31 All day Camping until Saturday',
    '2026-12-31 19:00 Dinner',
    '2026-12-31 23:00 Party',
    '2027-01-01 10:00 Festival until Fri 8 Jan',
  ]);
});

it('ignores an event without times, in case the API adds another kind', () => {
  expect(listEventsToday([event('Unknown', {})], NOON)).toEqual([]);
});

it('asks again sooner after a failure', () => {
  expect(calendarStaleTime({ status: 'on', events: [] })).toBe(300_000);
  expect(calendarStaleTime({ status: 'unavailable', events: [] })).toBe(0);
});
