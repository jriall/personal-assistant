import type { Area, Project } from '@personal-assistant/api-client';
import { NO_PLACE } from './notes';

/** Names of the pill colours, which each app defines in its own theme. */
export type PillColor =
  | 'blue-grey'
  | 'ochre'
  | 'purple'
  | 'teal'
  | 'stone'
  | 'blue'
  | 'green'
  | 'grey'
  | 'red'
  | 'amber'
  | 'sage';

/** The longest name of a project or area that the API accepts. */
export const NAME_MAX = 200;

export const EMPTY = '—';

/** Shown for an empty list that is filtered. */
export const NO_MATCHES = 'Nothing matches these filters.';

export type Option<Value> = {
  value: Value;
  label: string;
  /** For screen readers, when the label is made of symbols. */
  spokenLabel?: string;
  /** Shows the option as a pill. */
  color?: PillColor;
};

export const NONE = { value: null, label: EMPTY };

export const toOptions = <Value extends string>(
  labels: Record<Value, string>,
  colors: Record<Value, PillColor>,
): Option<Value>[] =>
  (Object.entries(labels) as [Value, string][]).map(([value, label]) => ({
    value,
    label,
    color: colors[value],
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

export const nameOf = (items: (Project | Area)[], id: string | null) =>
  items.find((item) => item.id === id)?.name ?? null;

/** The ID, if it belongs to an item that something new can be added to. */
export const ifActive = (items: (Project | Area)[], id: string | null) =>
  items.some((item) => item.id === id && item.archivedAt === null) ? id : null;

/** The filter with this name, or null when there is none or it is unknown. */
export const findFilter = <Value extends string>(
  options: Option<Value | null>[],
  name: string | null,
) => options.find(({ value }) => value === name)?.value ?? null;

/** Archived items can be chosen too, because they still have tasks in them. */
export const filterOptions = (
  name: 'project' | 'area',
  items: (Project | Area)[],
  /** Whether to offer what is not in any project or area. */
  { hasNone = false } = {},
): Option<string | null>[] => {
  const isArchived = ({ archivedAt }: Project | Area) => archivedAt !== null;
  return [
    { value: null, label: `All ${name}s` },
    ...(hasNone ? [{ value: NO_PLACE, label: `No ${name}` }] : []),
    ...[...items]
      .sort((a, b) => Number(isArchived(a)) - Number(isArchived(b)))
      .map((item) => ({
        value: item.id,
        label: isArchived(item) ? `${item.name} (archived)` : item.name,
      })),
  ];
};
