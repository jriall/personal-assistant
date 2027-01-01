import type { BookMatch } from '@personal-assistant/api-client';
import { countLabel } from './paging';

// Books and covers to choose from on Open Library, which the API asks.

/** How long after typing stops a title is looked for. */
export const MATCH_DELAY = 600;

/** The title to look for, or null while it is too short for the API. */
export const toMatchTitle = (typed: string) => {
  const title = typed.trim();
  return title.length < 3 ? null : title;
};

export const MATCH_HINT =
  'Choose a match to fill in the title, author and cover';
export const FINDING_MATCHES = 'Looking for matches…';
export const NO_MATCH = 'No matches. You can fill it in yourself.';
export const MATCHES_FAILED =
  'Could not look for matches. You can fill it in yourself.';

/** "1987 · 312 pages", for telling books with the same title apart. */
export const describeMatch = ({
  year,
  pageCount,
}: Pick<BookMatch, 'year' | 'pageCount'>) =>
  [year, pageCount && countLabel(pageCount, 'page')]
    .filter(Boolean)
    .join(' · ');

export const COVER_HINT =
  'Found by title and author. Choose the one that looks like yours.';
/** For a book without an author, whose title alone could be many books. */
export const AUTHOR_HINT =
  'Choose your book to fill in the author and cover. Your title stays as it is.';
export const NO_COVERS = 'None found. You can use a photo instead.';
