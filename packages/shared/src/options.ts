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
  /** Shows the option as this many stars out of five. */
  stars?: number;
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

/**
 * Projects or areas to choose from, from A to Z. Archived ones are left out,
 * except any already chosen, which would otherwise seem to have no name.
 */
export const placeOptions = (
  items: (Project | Area)[],
  currentIds: (string | null)[] = [],
): Option<string>[] =>
  items
    .filter(({ id, archivedAt }) => !archivedAt || currentIds.includes(id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ id, name, archivedAt }) => ({
      value: id,
      label: archivedAt ? `${name} (archived)` : name,
    }));

/** Where something can be, including nowhere. */
export const available = (
  items: (Project | Area)[],
  currentId: string | null = null,
): Option<string | null>[] => [NONE, ...placeOptions(items, [currentId])];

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

/** An archived project or area lists what is still in it on its own page. */
export const filterOptions = (
  name: 'project' | 'area',
  items: (Project | Area)[],
  {
    currentId = null,
    hasNone = false,
  }: {
    /** The filter in use, which may have been archived since. */
    currentId?: string | null;
    /** Whether to offer what is not in any project or area. */
    hasNone?: boolean;
  } = {},
): Option<string | null>[] => [
  { value: null, label: `All ${name}s` },
  ...(hasNone ? [{ value: NO_PLACE, label: `No ${name}` }] : []),
  ...placeOptions(items, [currentId]),
];
