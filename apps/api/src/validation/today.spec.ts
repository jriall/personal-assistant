import { afterEach, expect, it, vi } from 'vitest';
import { today } from './today.js';

afterEach(() => vi.useRealTimers());

it.each([
  // Winter: London matches UTC.
  ['Europe/London', '2026-01-31T23:59:59Z', '2026-01-31'],
  ['Europe/London', '2026-02-01T00:00:00Z', '2026-02-01'],
  // Summer: London is an hour ahead.
  ['Europe/London', '2026-07-01T22:59:59Z', '2026-07-01'],
  ['Europe/London', '2026-07-01T23:00:00Z', '2026-07-02'],
  // The clocks go forward at 01:00 on 29 March, so that day is 23 hours long.
  ['Europe/London', '2026-03-28T23:59:59Z', '2026-03-28'],
  ['Europe/London', '2026-03-29T00:00:00Z', '2026-03-29'],
  ['Europe/London', '2026-03-29T22:59:59Z', '2026-03-29'],
  ['Europe/London', '2026-03-29T23:00:00Z', '2026-03-30'],
  // They go back at 02:00 on 25 October, so that day is 25 hours long.
  ['Europe/London', '2026-10-24T22:59:59Z', '2026-10-24'],
  ['Europe/London', '2026-10-24T23:00:00Z', '2026-10-25'],
  ['Europe/London', '2026-10-25T23:59:59Z', '2026-10-25'],
  ['Europe/London', '2026-10-26T00:00:00Z', '2026-10-26'],
  // Elsewhere, at the same moment.
  ['Pacific/Auckland', '2026-12-31T12:00:00Z', '2027-01-01'],
  ['America/New_York', '2026-12-31T12:00:00Z', '2026-12-31'],
])('in %s at %s is %s', (timeZone, now, expected) => {
  vi.useFakeTimers({ now: new Date(now) });
  expect(today(timeZone)).toBe(expected);
});
