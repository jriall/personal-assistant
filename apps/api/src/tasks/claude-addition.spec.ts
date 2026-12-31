import { expect, it } from 'vitest';
import { withClaudeAddition } from './claude-addition.js';

const add = (
  description: string | null,
  timeZone = 'Europe/London',
  now = '2026-01-05T09:07:00Z',
) => withClaudeAddition(description, 'New', timeZone, new Date(now));

it.each([null, '', ' \n'])('starts a description that is %j', (description) =>
  expect(add(description)).toBe(
    '*Added by Claude on 5 January 2026 at 09:07*\n\nNew',
  ),
);

it('keeps what is there exactly as it is', () =>
  expect(add('- One\n- Two  \n')).toBe(
    '- One\n- Two  \n\n\n*Added by Claude on 5 January 2026 at 09:07*\n\nNew',
  ));

it.each([
  ['Europe/London', '2026-07-01T23:00:00Z', '2 July 2026 at 00:00'],
  ['America/New_York', '2026-07-01T23:00:00Z', '1 July 2026 at 19:00'],
])('uses the date and time in %s', (timeZone, now, words) =>
  expect(add(null, timeZone, now)).toContain(`on ${words}*`),
);
