import { lengthOf, type BaseEvent } from '../events/event.js';
import type { SearchResults } from './search.dto.js';

export interface SearchPerformedEvent extends BaseEvent {
  name: 'search.performed';
  data: {
    textLength: number;
    /** How many different words were searched for. */
    wordCount: number;
    /** How many items were found, including any that were not returned. */
    resultCount: number;
    /** Whether the results are only similar, because nothing had every word. */
    isFuzzy: boolean;
  };
}

export const searchPerformedEvent = (
  text: string,
  words: string[],
  { total, isFuzzy }: SearchResults,
): SearchPerformedEvent => ({
  name: 'search.performed',
  data: {
    textLength: lengthOf(text),
    wordCount: words.length,
    resultCount: total,
    isFuzzy,
  },
});
