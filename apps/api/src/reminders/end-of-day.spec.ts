import { expect, it } from 'vitest';
import { endOfDay } from './end-of-day.js';

it.each([
  ['in winter', 'Europe/London', '2027-01-05T21:00Z', '2027-01-06T00:00Z'],
  ['in summer', 'Europe/London', '2027-05-05T20:00Z', '2027-05-05T23:00Z'],
  // 23 and 25 hours long.
  ['in a short day', 'Europe/London', '2027-03-28T00:00Z', '2027-03-28T23:00Z'],
  ['in a long day', 'Europe/London', '2027-10-30T23:00Z', '2027-11-01T00:00Z'],
  ['elsewhere', 'Asia/Kolkata', '2027-01-05T18:00Z', '2027-01-05T18:30Z'],
])('finds midnight %s', (_, timeZone, now, expected) => {
  expect(endOfDay(timeZone, new Date(now))).toEqual(new Date(expected));
});
