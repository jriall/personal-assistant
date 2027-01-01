import type { ItemType } from '../prisma/lock-item.js';

/**
 * What every event has. Each feature extends it for its own events, and keeps
 * them beside the code that records them. Events outlive that code, so do not
 * rename one or its fields, or change what they mean.
 */
export interface BaseEvent {
  /** Such as `task.updated`. */
  name: string;
  /** The item that it is about, if there is one. */
  item?: {
    type:
      | ItemType
      | 'image'
      | 'cover'
      | 'attachment'
      | 'notification'
      | 'habit_day';
    id: string;
  };
  /** Anything else about it. Never what the user wrote, only its length. */
  data: object;
}

/**
 * The old and new value of each field that differs. For new text that is as
 * long as the old, both are the same length.
 */
export type Changes<State> = {
  [Field in keyof State]?: { from: State[Field]; to: State[Field] };
};

export const lengthOf = (text: string | null) => text?.length ?? 0;

/**
 * Compares an item before and after, using what its events say about it. New
 * text can be as long as the old, so `toText` gives the text itself for each
 * field that only holds a length.
 */
export function findChanges<Item, State extends object>(
  before: Item,
  after: Item,
  toState: (item: Item) => State,
  toText: (item: Item) => { [Field in keyof State]?: string | null },
): Changes<State> {
  const [from, to] = [toState(before), toState(after)];
  const [oldText, newText] = [toText(before), toText(after)];
  const changes: Changes<State> = {};
  for (const field of Object.keys(from) as (keyof State)[]) {
    if (
      JSON.stringify(from[field]) !== JSON.stringify(to[field]) ||
      (oldText[field] ?? '') !== (newText[field] ?? '')
    ) {
      changes[field] = { from: from[field], to: to[field] };
    }
  }
  return changes;
}

/** An update can be sent without changing anything, which is not an event. */
export const hasChanges = ({ data }: { data: { changes: object } }) =>
  Object.keys(data.changes).length > 0;
