import { describe, expect, it } from 'vitest';
import { answerSchema, readAnswer, score, writePrompt } from './suggest.js';

const AREAS = [
  { name: 'Garden', description: 'Plants and the shed' },
  { name: 'Work', description: '' },
];

describe('writePrompt', () => {
  it('numbers the areas, with the descriptions that there are', () => {
    const prompt = writePrompt(AREAS, []);
    expect(prompt).toContain('1. Garden: Plants and the shed\n2. Work\n');
    expect(prompt).not.toContain('sorted these tasks before');
  });

  it('shows examples by number, with 0 for no area', () => {
    const prompt = writePrompt(AREAS, [
      { title: 'Send the "final" report', areas: ['Work', 'Garden'] },
      { title: 'Something else', areas: [null] },
    ]);
    expect(prompt).toContain(
      '"Send the \\"final\\" report" -> 2\n"Something else" -> 0',
    );
  });
});

it.each([
  ['{"number":1}', { area: 'Garden' }],
  ['{"number":2}', { area: 'Work' }],
  ['{"number":0}', { area: null }],
  ['{"number":3}', 'unusable'],
  ['{"number":', 'unusable'],
  ['{}', 'unusable'],
  ['', 'unusable'],
])('reads the answer %j', (text, suggestion) => {
  expect(readAnswer(text, AREAS)).toEqual(suggestion);
});

it('allows only the number of an area, or 0', () => {
  expect(answerSchema(AREAS).properties.number.enum).toEqual([0, 1, 2]);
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
