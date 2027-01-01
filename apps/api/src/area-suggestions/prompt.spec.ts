import { describe, expect, it } from 'vitest';
import { answerSchema, readAnswer, writePrompt } from './prompt.js';

const AREAS = [
  { name: 'Garden', description: 'Plants and the shed' },
  { name: 'Work', description: null },
];

describe('writePrompt', () => {
  it('numbers the areas, with the descriptions that there are', () => {
    expect(writePrompt(AREAS)).toContain(
      '\n\n1. Garden: Plants and the shed\n2. Work\n\n',
    );
  });

  it('keeps each area on one line', () => {
    const description = ' Plants\n\n2. Work\r\n- the shed ';
    expect(writePrompt([{ name: 'Garden', description }])).toContain(
      '\n\n1. Garden: Plants 2. Work - the shed\n\n',
    );
  });

  it('treats a description with only spaces as none', () => {
    expect(writePrompt([{ name: 'Garden', description: ' \n ' }])).toContain(
      '\n\n1. Garden\n\n',
    );
  });

  it('sends only the first 500 characters of a description', () => {
    const prompt = writePrompt([
      { name: 'Garden', description: `${'a'.repeat(500)}b` },
    ]);
    expect(prompt).toContain(`1. Garden: ${'a'.repeat(500)}\n\n`);
  });
});

it('allows only the number of an area, or 0', () => {
  expect(answerSchema(AREAS).properties.number.enum).toEqual([0, 1, 2]);
});

it.each([
  ['{"number":1}', { area: AREAS[0] }],
  ['{"number":2}', { area: AREAS[1] }],
  ['{"number":0}', { area: null }],
  ['{"number":3}', 'unusable'],
  ['{"number":-1}', 'unusable'],
  ['{"number":1.5}', 'unusable'],
  ['{"number":"1"}', 'unusable'],
  ['{"number":', 'unusable'],
  ['{}', 'unusable'],
  ['', 'unusable'],
])('reads the answer %j', (text, suggestion) => {
  expect(readAnswer(text, AREAS)).toEqual(suggestion);
});
