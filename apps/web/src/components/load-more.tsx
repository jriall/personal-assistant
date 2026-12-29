import { ErrorAlert } from '@/components/error-alert';
import { Button } from '@/components/ui/button';
import type { usePagedList } from '@/hooks/use-paged-list';

/** Loads the next page of a list. Shows nothing once there are no more. */
export function LoadMore({
  name,
  list: { query, isLoadingMore, loadMore },
}: {
  /** What the list holds, such as "tasks". */
  name: string;
  list: Pick<
    ReturnType<typeof usePagedList>,
    'query' | 'isLoadingMore' | 'loadMore'
  >;
}) {
  if (!query.data?.hasMore) return null;
  return (
    <div className="mt-4 flex flex-col items-center gap-3">
      <ErrorAlert
        title={`Could not load more ${name}`}
        error={query.isFetchNextPageError ? query.error : null}
      />
      <Button
        variant="secondary"
        // Disabling it would lose keyboard focus.
        aria-disabled={isLoadingMore}
        onClick={() => void loadMore()}
      >
        {isLoadingMore ? 'Loading…' : 'Load More'}
      </Button>
    </div>
  );
}
