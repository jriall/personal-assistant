import type { UseQueryResult } from '@tanstack/react-query';
import { ErrorAlert } from '@/components/error-alert';
import { Button } from '@/components/ui/button';

/** Says why a page could not load, and retries whatever failed. */
export function LoadError({
  title,
  queries,
}: {
  title: string;
  queries: UseQueryResult[];
}) {
  const failed = queries.filter((query) => query.error);
  return (
    <div className="flex flex-col items-start gap-3">
      <ErrorAlert title={title} error={failed[0]?.error ?? null} />
      <Button
        variant="secondary"
        disabled={queries.some((query) => query.isFetching)}
        onClick={() => failed.forEach((query) => void query.refetch())}
      >
        Try again
      </Button>
    </div>
  );
}
