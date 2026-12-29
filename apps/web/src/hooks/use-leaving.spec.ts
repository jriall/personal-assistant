import { expect, it } from 'vitest';
import { mergeRows, type Row } from './use-leaving';

const items = (ids: string) => [...ids].map((id) => ({ id }));
const show = (rows: Row<{ id: string }>[]) =>
  rows.map(({ item, isOpen }) => (isOpen ? item.id : `(${item.id})`)).join('');

it('keeps what has left where it was', () => {
  const rows = mergeRows([], items('abcd'));
  expect(show(mergeRows(rows, items('ad')))).toBe('a(b)(c)d');
  expect(show(mergeRows(rows, items('bcd')))).toBe('(a)bcd');
  expect(show(mergeRows(rows, []))).toBe('(a)(b)(c)(d)');
});

it('opens again what returns before it has closed', () => {
  const rows = mergeRows(mergeRows([], items('abc')), items('ac'));
  expect(show(mergeRows(rows, items('abc')))).toBe('abc');
});

it('only calls an item new if the list was already on screen', () => {
  const rows = mergeRows([], items('a'));
  expect(rows.map(({ isNew }) => isNew)).toEqual([false]);
  expect(mergeRows(rows, items('ba')).map(({ isNew }) => isNew)).toEqual([
    true,
    false,
  ]);
});
