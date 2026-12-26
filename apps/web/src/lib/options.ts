import type { Area, Project } from '@personal-assistant/api-client';

export const EMPTY = '—';

export type Option<Value> = { value: Value; label: string };

export const NONE = { value: null, label: EMPTY };

export const toOptions = <Value extends string>(
  labels: Record<Value, string>,
) =>
  (Object.entries(labels) as [Value, string][]).map(([value, label]) => ({
    value,
    label,
  }));

/** Nothing can be added to an archived item, but a task already in one stays. */
export const available = (
  items: (Project | Area)[],
  currentId: string | null = null,
) => [
  NONE,
  ...items
    .filter(({ id, archivedAt }) => archivedAt === null || id === currentId)
    .map(({ id, name }) => ({ value: id, label: name })),
];
