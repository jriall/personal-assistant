'use client';

import {
  countLabel,
  noResults,
  SEARCH_HINT,
  SEARCH_MAX,
  SIMILAR_RESULTS,
  toSearch,
} from '@personal-assistant/shared';
import { useState } from 'react';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { LoadMore } from '@/components/load-more';
import { SearchResultRow } from '@/components/search-result-row';
import { Ship } from '@/components/ship';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { usePagedList } from '@/hooks/use-paged-list';
import { useSearchText } from '@/hooks/use-search-text';
import { search as searchItems } from '@/lib/api';

/** The header's button moves to this when the page is already open. */
export const SEARCH_INPUT_ID = 'search-text';

export function SearchPage() {
  const { text, search } = useSearchText();
  const [typed, setTyped] = useState(text);
  const [lastText, setLastText] = useState(text);
  // Going back, or opening the page from its address, changes what was typed.
  if (text !== lastText) {
    setLastText(text);
    setTyped(text);
  }
  const current = toSearch(text);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl sm:text-4xl font-semibold">Search</h1>
      <form
        role="search"
        className="flex max-w-2xl gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const next = toSearch(typed);
          if (next) search(next.text);
        }}
      >
        <Input
          id={SEARCH_INPUT_ID}
          type="search"
          aria-label="Search"
          autoFocus
          autoComplete="off"
          maxLength={SEARCH_MAX}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <Button type="submit">Search</Button>
      </form>
      {current ? (
        <Results text={current.text} />
      ) : (
        <p className="text-muted-foreground">{SEARCH_HINT}</p>
      )}
    </div>
  );
}

function Results({ text }: { text: string }) {
  const paged = usePagedList(['search', text], (paging, isRefresh) =>
    searchItems({ text, isRefresh, ...paging }),
  );
  const { query } = paged;
  // Load More goes away at the end.
  const container = useKeepFocus(query.data);

  // The results of the last search would look like those of this one.
  if (!query.data || query.isPlaceholderData) {
    return query.error ? (
      <LoadError title="Could not search" queries={[query]} />
    ) : (
      <ListSkeleton label="Searching" />
    );
  }
  const { items, total } = query.data;
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-lg text-muted-foreground">
        <Ship />
        <p role="status" className="max-w-full break-words">
          {noResults(text)}
        </p>
      </div>
    );
  }
  return (
    <div {...container} className="animate-in outline-none fade-in-0">
      <p role="status" className="pb-2 text-sm text-muted-foreground">
        {items[0]?.isSimilar && `${SIMILAR_RESULTS} `}
        {countLabel(total, 'result')}
      </p>
      <ul aria-label="Results" className="border-t">
        {items.map((item) => (
          <SearchResultRow key={item.id} result={item} />
        ))}
      </ul>
      <LoadMore name="results" list={paged} />
    </div>
  );
}
