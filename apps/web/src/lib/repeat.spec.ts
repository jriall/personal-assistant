import type { Schedule } from '@personal-assistant/api-client';
import { describe, expect, it } from 'vitest';
import {
  changedParts,
  changeOften,
  newRepeat,
  parseEvery,
  toRepeatDraft,
  toSchedule,
} from './repeat';

const saved: Schedule = {
  repeatFrom: 'schedule',
  every: 1,
  unit: 'month',
  startsOn: '2027-01-27',
};

it.each([
  ['1', 1],
  [' 3 ', 3],
  ['365', 365],
  ['366', undefined],
  ['0', undefined],
  ['-1', undefined],
  ['1.5', undefined],
  ['1e2', undefined],
  ['', undefined],
])('reads "%s" as %s', (text, expected) => {
  expect(parseEvery(text)).toBe(expected);
});

describe('a schedule in a form', () => {
  it('shows a common one by name, and any other as custom', () => {
    expect(toRepeatDraft(saved).often).toBe('month');
    expect(toRepeatDraft({ ...saved, every: 3 }).often).toBe('custom');
    // There is no choice of its own for every day.
    expect(toRepeatDraft({ ...saved, unit: 'day' }).often).toBe('custom');
  });

  it('is not complete without a first date and a number', () => {
    expect(toSchedule(newRepeat('week', null))).toBeUndefined();
    const draft = newRepeat('week', '2027-01-27');
    expect(toSchedule(draft)).toEqual({ ...saved, unit: 'week' });
    expect(toSchedule({ ...draft, every: '' })).toBeUndefined();
  });

  it('returns to every one when a common choice is made', () => {
    const draft = toRepeatDraft({ ...saved, every: 3 });
    expect(toSchedule(changeOften(draft, 'year'))).toEqual({
      ...saved,
      unit: 'year',
    });
    expect(toSchedule(changeOften(draft, 'custom'))?.every).toBe(3);
  });
});

it('sends only the parts of a schedule that changed', () => {
  expect(changedParts(saved, { ...saved })).toEqual({});
  expect(
    changedParts(saved, { ...saved, repeatFrom: 'completion', every: 2 }),
  ).toEqual({ repeatFrom: 'completion', every: 2 });
  expect(changedParts(saved, { ...saved, startsOn: '2027-02-01' })).toEqual({
    startsOn: '2027-02-01',
  });
});
