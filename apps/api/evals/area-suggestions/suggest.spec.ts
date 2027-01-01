import { expect, it } from 'vitest';
import { score, writeExamples } from './suggest.js';

const AREAS = [
  { name: 'Garden', description: 'Plants and the shed' },
  { name: 'Work', description: '' },
];

it('shows examples by number, with 0 for no area', () => {
  expect(
    writeExamples(AREAS, [
      { title: 'Send the "final" report', areas: ['Work', 'Garden'] },
      { title: 'Something else', areas: [null] },
    ]),
  ).toContain('"Send the \\"final\\" report" -> 2\n"Something else" -> 0');
  expect(writeExamples(AREAS, [])).toBe('');
});

it('counts each way of being right and wrong', () => {
  const garden = { title: 'Sharpen the lawnmower', areas: ['Garden'] };
  const either = {
    title: 'Order seeds for the office',
    areas: ['Work', 'Garden'],
  };
  const maybe = { title: 'Replace the torn gloves', areas: ['Garden', null] };
  const none = { title: 'Something else', areas: [null] };
  expect(
    score([
      { task: garden, suggestion: { area: 'Garden' } },
      { task: either, suggestion: { area: 'Garden' } },
      { task: garden, suggestion: { area: 'Work' } },
      { task: garden, suggestion: { area: null } },
      { task: garden, suggestion: 'unusable' },
      { task: maybe, suggestion: { area: null } },
      { task: none, suggestion: { area: 'Work' } },
      { task: none, suggestion: { area: null } },
    ]),
  ).toEqual({
    tasks: 8,
    suggested: 4,
    right: 2,
    unwanted: 1,
    missed: 1,
    unusable: 1,
    mostCommon: 6,
  });
});
