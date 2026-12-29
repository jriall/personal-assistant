import { useState } from 'react';

export type Row<Item> = {
  item: Item;
  /** False once it has left the list, but is still closing. */
  isOpen: boolean;
  /** Whether it joined a list that was already on screen. */
  isNew: boolean;
};

/**
 * Keeps what has left a list, where it was, until it has finished closing. Call
 * `remove` then.
 */
export function useLeaving<Item extends { id: string }>(items: Item[]) {
  const [rows, setRows] = useState<Row<Item>[]>([]);
  const next = mergeRows(rows, items);
  const isSame =
    next.length === rows.length &&
    next.every(
      ({ item, isOpen }, index) =>
        item === rows[index]?.item && isOpen === rows[index].isOpen,
    );
  if (!isSame) setRows(next);

  return {
    rows: isSame ? rows : next,
    remove: (id: string) =>
      setRows((current) =>
        current.filter(({ item, isOpen }) => isOpen || item.id !== id),
      ),
  };
}

/** The items in their own order, with each that has left after what it followed. */
export function mergeRows<Item extends { id: string }>(
  rows: Row<Item>[],
  items: Item[],
): Row<Item>[] {
  const merged = items.map((item) => ({
    item,
    isOpen: true,
    isNew:
      rows.find((row) => row.item.id === item.id)?.isNew ?? rows.length > 0,
  }));
  rows.forEach((row, index) => {
    if (items.some(({ id }) => id === row.item.id)) return;
    const previous = rows[index - 1]?.item.id;
    const after = merged.findIndex(({ item }) => item.id === previous);
    merged.splice(after + 1, 0, { ...row, isOpen: false });
  });
  return merged;
}
