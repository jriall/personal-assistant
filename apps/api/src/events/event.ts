/**
 * What every event has. Each feature extends it for its own events, and keeps
 * them beside the code that records them. Events outlive that code, so do not
 * rename one or its fields, or change what they mean.
 */
export interface BaseEvent {
  /** Such as `task.updated`. */
  name: string;
  /** The item that it is about, if there is one. */
  itemType?: string;
  itemId?: string;
  /** Anything else about it. Never what the user wrote, only its length. */
  data: object;
}

/** The old and new value of each field that differs. */
export type Changes<State> = {
  [Field in keyof State]?: { from: State[Field]; to: State[Field] };
};

export const lengthOf = (text: string | null) => text?.length ?? 0;

/** Compares an item before and after, using what its events say about it. */
export function findChanges<Item extends object, State extends object>(
  before: Item,
  after: Item,
  toState: (item: Item) => State,
): Changes<State> {
  const [from, to] = [toState(before), toState(after)];
  const changes: Changes<State> = {};
  for (const field of Object.keys(from) as (keyof State & string)[]) {
    if (
      JSON.stringify(from[field]) !== JSON.stringify(to[field]) ||
      hasNewText(before, after, field)
    ) {
      changes[field] = { from: from[field], to: to[field] };
    }
  }
  return changes;
}

/** For a field such as `titleLength`, because new text can be as long as old. */
function hasNewText(before: object, after: object, field: string) {
  if (!field.endsWith('Length')) return false;
  const text = field.slice(0, -'Length'.length);
  const read = (item: object) => (item as Record<string, unknown>)[text] ?? '';
  return read(before) !== read(after);
}
