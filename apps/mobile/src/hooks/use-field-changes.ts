import { useState } from 'react';
import { useItemChange } from '@/hooks/use-item-change';
import type { ItemChange } from '@/lib/item-changes';

/** Saves each property of an item as soon as it is chosen. */
export function useFieldChanges<Values extends object>(
  toChange: (changes: Partial<Values>, property: string) => ItemChange,
) {
  const { mutateAsync } = useItemChange();
  // What was chosen, until it is saved. A failure returns to the saved value.
  const [pending, setPending] = useState<Partial<Values>>({});

  async function save(changes: Partial<Values>, property: string) {
    setPending((current) => ({ ...current, ...changes }));
    try {
      await mutateAsync(toChange(changes, property));
    } catch {
      // Already shown in a toast.
    }
    setPending((current) => {
      const next = { ...current };
      for (const field of Object.keys(changes) as (keyof Values)[]) {
        // Another choice may have been made since.
        if (next[field] === changes[field]) delete next[field];
      }
      return next;
    });
  }

  return {
    pending,
    /** `property` names what changed. */
    change: (changes: Partial<Values>, property: string) =>
      void save(changes, property),
  };
}
