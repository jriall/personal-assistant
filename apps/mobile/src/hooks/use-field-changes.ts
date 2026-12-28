import { notifyManager } from '@tanstack/react-query';
import { useState } from 'react';
import { useItemChange } from '@/hooks/use-item-change';
import type { ItemChange } from '@/lib/item-changes';

/** Saves each property of an item as soon as it is chosen. */
export function useFieldChanges<Values extends object>(
  /** `pending` is what was already being saved. */
  toChange: (
    changes: Partial<Values>,
    property: string,
    pending: Partial<Values>,
  ) => ItemChange,
) {
  const { mutateAsync } = useItemChange();
  // What was chosen, until it is saved. A failure returns to the saved value.
  const [pending, setPending] = useState<Partial<Values>>({});

  async function save(changes: Partial<Values>, property: string) {
    setPending((current) => ({ ...current, ...changes }));
    const finish = () =>
      setPending((current) => {
        const next = { ...current };
        for (const field of Object.keys(changes) as (keyof Values)[]) {
          // Another choice may have been made since.
          if (next[field] === changes[field]) delete next[field];
        }
        return next;
      });
    try {
      await mutateAsync(toChange(changes, property, pending));
      // The lists have loaded the new value, but tell the screen a moment later.
      // Waiting in the same queue stops the old value from showing in between.
      notifyManager.schedule(finish);
    } catch {
      // Already shown in a toast.
      finish();
    }
  }

  return {
    pending,
    /** `property` names what changed. */
    change: (changes: Partial<Values>, property: string) =>
      void save(changes, property),
  };
}
