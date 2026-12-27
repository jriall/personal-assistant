import { expect, it } from 'vitest';
import { readFilter, writeFilter } from './filter-params';

const options = ['a', 'b', 'c'].map((value) => ({ value, label: value }));

it.each([
  ['the default', ['a', 'b'], ['a', 'b'], []],
  ['the default, chosen in another order', ['b', 'a'], ['a', 'b'], []],
  ['other choices, in order', ['c', 'a'], ['a', 'b'], ['a', 'c']],
  ['nothing, with a default', [], ['a', 'b'], ['all']],
  ['nothing, without a default', [], [], []],
])('keeps %s in the address', (_, chosen, defaults, expected) => {
  const params = writeFilter(chosen, options, defaults);
  expect(params).toEqual(expected);
  expect(readFilter(params, options, defaults)).toEqual([...chosen].sort());
});

it('ignores unknown values', () => {
  expect(readFilter(['x', 'c'], options, ['a'])).toEqual(['c']);
  expect(readFilter(['x'], options, ['a'])).toEqual(['a']);
});
