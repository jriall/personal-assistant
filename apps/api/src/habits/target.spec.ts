import { expect, it } from 'vitest';
import { changeTarget } from './target.js';

// 27 January 2027 is a Wednesday.
const TODAY = '2027-01-27';
const weekly = { startsOn: '2026-11-02', amount: 3, period: 'week' } as const;

it('changes nothing without a difference', () => {
  expect(changeTarget(weekly, {}, TODAY)).toBeNull();
  const same = { amount: 3, period: 'week' } as const;
  expect(changeTarget(weekly, same, TODAY)).toBeNull();
});

it('counts a new amount from the start of the current period', () => {
  expect(changeTarget(weekly, { amount: 4 }, TODAY)).toEqual({
    target: { startsOn: '2027-01-25', amount: 4, period: 'week' },
    isReplacement: false,
  });
});

it('counts a new period from today', () => {
  expect(changeTarget(weekly, { amount: 1, period: 'day' }, TODAY)).toEqual({
    target: { startsOn: TODAY, amount: 1, period: 'day' },
    isReplacement: false,
  });
});

it('replaces a target whose first period has not ended', () => {
  // It began on Tuesday, so the week has no earlier target of its own.
  const started = { ...weekly, startsOn: '2027-01-26' };
  expect(changeTarget(started, { amount: 4 }, TODAY)).toEqual({
    target: { ...started, amount: 4 },
    isReplacement: true,
  });
});

it('undoes a change of period made on the same day', () => {
  const changed = changeTarget(weekly, { period: 'day' }, TODAY);
  if (!changed) throw new Error('Nothing changed');
  expect(changeTarget(changed.target, { period: 'week' }, TODAY)).toEqual({
    target: { startsOn: TODAY, amount: 3, period: 'week' },
    isReplacement: true,
  });
});
