import type {
  Search,
  SearchResult,
  SearchResults,
} from '@personal-assistant/api-client';
import type { PillColor } from './options';
import type { Page } from './paging';
import { statusColors, statusLabels } from './tasks';

/** The most characters that the API accepts. */
export const SEARCH_MAX = 200;

export const SEARCH_HINT =
  'Find any task, project, area, note, book or birthday by its title, name, author or description.';

export const SIMILAR_RESULTS = 'No exact matches. Showing similar results.';

export const noResults = (text: string) => `Nothing matches “${text}”.`;

export const resultLabels: Record<SearchResult['type'], string> = {
  task: 'Task',
  project: 'Project',
  area: 'Area',
  book: 'Book',
  note: 'Note',
  birthday: 'Birthday',
};

/** The body of a search, or null if there is nothing to search for. */
export const toSearch = (text: string): Pick<Search, 'text'> | null =>
  text.trim() ? { text: text.trim() } : null;

/** A result that knows whether it is only similar to what was searched for. */
export type FoundItem = SearchResult & { isSimilar: boolean };

/** Keeps `isFuzzy` with the items, because joining pages leaves out the rest. */
export const toFoundItems = ({
  items,
  total,
  isFuzzy,
}: SearchResults): Page<FoundItem> => ({
  items: items.map((item) => ({ ...item, isSimilar: isFuzzy })),
  total,
});

/** How a result has ended, if it has. It can be both finished and archived. */
export function resultStates({
  outcome,
  archivedAt,
}: Pick<SearchResult, 'outcome' | 'archivedAt'>) {
  const states: { label: string; color: PillColor }[] = [];
  // The Android app can be older than the API, and not know an outcome.
  if (outcome && outcome in statusLabels) {
    states.push({ label: statusLabels[outcome], color: statusColors[outcome] });
  }
  if (archivedAt) states.push({ label: 'Archived', color: 'stone' });
  return states;
}
