import { expect, it } from 'vitest';
import { describeDue } from './due-dates';

it.each([
  ['2026-12-20', '9 days overdue', 'overdue'],
  ['2026-12-28', '1 day overdue', 'overdue'],
  ['2026-12-29', 'Today', 'today'],
  ['2026-12-30', 'Tomorrow', null],
  ['2026-12-31', '31 Dec', null],
  // The year is only needed once the date could be mistaken for another.
  ['2027-01-07', '7 Jan', null],
  ['2027-12-07', '7 Dec 2027', null],
])('describes something open that is due on %s', (date, label, urgency) => {
  expect(
    describeDue(date, { isOpen: true, currentDate: '2026-12-29' }),
  ).toMatchObject({ date, label, urgency });
});

it.each([
  ['2025-12-28', '28 Dec 2025'],
  ['2026-12-28', '28 Dec'],
  ['2026-12-29', '29 Dec'],
  ['2026-12-30', '30 Dec'],
])('shows only the date of something finished: %s', (date, label) => {
  expect(
    describeDue(date, { isOpen: false, currentDate: '2026-12-29' }),
  ).toMatchObject({ label, urgency: null });
});

it('says the whole date to screen readers', () => {
  const spoken = (date: string) =>
    describeDue(date, { isOpen: true, currentDate: '2026-12-29' }).spokenLabel;
  expect(spoken('2026-12-27')).toBe('27 Dec 2026, overdue');
  expect(spoken('2026-12-29')).toBe('29 Dec 2026, today');
  expect(spoken('2026-12-30')).toBe('30 Dec 2026');
});
