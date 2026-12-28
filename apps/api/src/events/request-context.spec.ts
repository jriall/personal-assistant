import { expect, it } from 'vitest';
import { toTimeZone } from './request-context.js';

it.each([
  ['Asia/Hong_Kong', 'Asia/Hong_Kong'],
  // Node calls these Asia/Calcutta and Europe/Kiev.
  ['Asia/Kolkata', 'Asia/Kolkata'],
  ['Europe/Kyiv', 'Europe/Kyiv'],
  ['UTC', 'UTC'],
  ['+08:00', null],
  ['Private/Text', null],
  ['', null],
  [undefined, null],
])('reads the time zone %s as %s', (value, expected) => {
  expect(toTimeZone(value)).toBe(expected);
});
