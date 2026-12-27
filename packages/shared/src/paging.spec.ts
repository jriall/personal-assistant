import { describe, expect, it } from 'vitest';
import { countLabel, joinPages, nextOffset } from './paging';

const page = (from: number, count: number, total: number) => ({
  items: Array.from({ length: count }, (_, index) => ({
    id: String(from + index),
  })),
  total,
});

describe('paging', () => {
  it('continues until everything has been loaded', () => {
    const pages = [page(0, 25, 55)];
    expect(nextOffset(pages)).toBe(25);
    pages.push(page(25, 25, 55));
    expect(nextOffset(pages)).toBe(50);
    pages.push(page(50, 5, 55));
    expect(nextOffset(pages)).toBeUndefined();
    expect(joinPages(pages).items).toHaveLength(55);
    expect(joinPages(pages)).toMatchObject({ total: 55, hasMore: false });
  });

  it('stops after a page that is exactly full, or an empty list', () => {
    expect(nextOffset([page(0, 25, 25)])).toBeUndefined();
    expect(nextOffset([page(0, 0, 0)])).toBeUndefined();
  });

  it('stops if the remaining items have gone', () => {
    expect(nextOffset([page(0, 25, 26), page(25, 0, 26)])).toBeUndefined();
  });

  it('uses the latest total, and shows a repeated item once', () => {
    const joined = joinPages([page(0, 25, 26), page(24, 3, 27)]);
    expect(joined.items.map(({ id }) => id)).toEqual(
      Array.from({ length: 27 }, (_, index) => String(index)),
    );
    expect(joined.total).toBe(27);
  });
});

it('counts in words', () => {
  expect(countLabel(1, 'task')).toBe('1 task');
  expect(countLabel(0, 'task')).toBe('0 tasks');
  expect(countLabel(1234, 'task')).toBe('1,234 tasks');
});
