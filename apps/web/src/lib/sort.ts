export type SortValue = string | number | null;
export type Direction = 'ascending' | 'descending';

const collator = new Intl.Collator('en-GB', { numeric: true });

function compare(a: string | number, b: string | number) {
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : collator.compare(String(a), String(b));
}

/** Empty values come last in both directions. Ties keep their order. */
export const sortItems = <Item>(
  items: Item[],
  sortBy: (item: Item) => SortValue,
  direction: Direction,
) =>
  items.toSorted((first, second) => {
    const a = sortBy(first);
    const b = sortBy(second);
    if (a === null || b === null) {
      return Number(a === null) - Number(b === null);
    }
    return direction === 'ascending' ? compare(a, b) : compare(b, a);
  });
