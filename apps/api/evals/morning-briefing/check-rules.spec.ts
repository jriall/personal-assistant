import { expect, it } from 'vitest';
import { findBrokenRules } from './check-rules.js';

const SENT = `Now: Tuesday 05:00
Free today: before 09:00, after 10:00

Events:
- Today, 09:00-10:00, own: "Dentist"`;

it.each([
  'Pay the bill before 9:00, as the dentist is at 09:00.',
  'Move one of them, either before 9:00 or later after 10:00.',
  "Nowhere is free until 10:00, so take the dentist's form with you.",
])('allows %j', (briefing) => {
  expect(findBrokenRules(briefing, SENT)).toEqual([]);
});

it.each([
  ['word '.repeat(51).trim(), '51 words'],
  ['Pay the bill now.', 'says "now"'],
  ['Pay the bill later.', 'says "later"'],
  ['You are free this morning.', 'says "this morning"'],
  ['You are free from 10:30.', 'invented 10:30'],
  // When it was written, not a time to do anything.
  ['Start at 05:00.', 'invented 05:00'],
  ['Good luck!', 'is not plain, calm text'],
  ['- Pay the bill', 'is not plain, calm text'],
  ['Pay the bill 🎉', 'is not plain, calm text'],
])('finds what is wrong with %j', (briefing, rule) => {
  expect(findBrokenRules(briefing, SENT)).toEqual([rule]);
});
