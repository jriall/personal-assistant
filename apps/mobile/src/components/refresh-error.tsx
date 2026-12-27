import { errorMessage, formatTime } from '@personal-assistant/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { Text } from '@/components/ui/text';

/** Says that what is shown could not be refreshed, and how old it is. */
export function RefreshError({
  name,
  queries,
  className,
}: {
  /** What is shown, such as "your tasks". */
  name: string;
  /** All of them must have data. */
  queries: UseQueryResult[];
  className?: string;
}) {
  const error = queries.find((query) => query.error)?.error;
  if (!error) return null;
  const updatedAt = Math.min(...queries.map((query) => query.dataUpdatedAt));
  return (
    <Text role="alert" className={className}>
      <Text className="text-sm text-destructive">
        Could not refresh {name}. {errorMessage(error)}
      </Text>
      <Text className="text-sm text-muted-foreground">
        {' '}
        Last updated {formatTime(new Date(updatedAt).toISOString())}.
      </Text>
    </Text>
  );
}
