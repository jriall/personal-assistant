import type { UseQueryResult } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { LoadError } from '@/components/load-error';
import { RefreshError } from '@/components/refresh-error';
import { Ship } from '@/components/ship';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

/**
 * What is below the tabs of the habits. Everything scrolls together, because
 * there are few habits, and they are in groups.
 */
export function HabitView({
  name,
  queries,
  isLoaded,
  empty,
  onRefresh,
  children,
}: {
  /** What it shows, such as "your habits". */
  name: string;
  queries: UseQueryResult[];
  /** Whether there is something to show, which may be an old copy. */
  isLoaded: boolean;
  /** Shown instead, if there are no habits. */
  empty?: string | false;
  /** Refreshes what is not in `queries`. */
  onRefresh?: () => Promise<unknown>;
  children: ReactNode;
}) {
  // Only for a refresh that the user asked for.
  const [isRefreshing, setIsRefreshing] = useState(false);
  const error = queries.find((query) => query.error)?.error;

  async function refresh() {
    setIsRefreshing(true);
    await Promise.all([
      ...queries.map((query) => query.refetch()),
      onRefresh?.(),
    ]);
    setIsRefreshing(false);
  }

  return (
    <ScrollView
      testID="habits"
      // Leaves room to scroll the last row clear of the + button.
      contentContainerClassName="grow pb-24"
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          colors={[colors.ring]}
          progressBackgroundColor={colors.accent}
          onRefresh={() => void refresh()}
        />
      }
    >
      {isLoaded ? (
        <>
          <RefreshError name={name} queries={queries} className="px-4 pt-3" />
          {empty ? (
            <View className="grow items-center justify-center gap-4 p-6">
              <Ship />
              <Text className="text-center text-lg text-muted-foreground">
                {empty}
              </Text>
            </View>
          ) : (
            children
          )}
        </>
      ) : error ? (
        <LoadError
          title={`Could not load ${name}`}
          error={error}
          isRetrying={isRefreshing}
          onRetry={() => void refresh()}
        />
      ) : (
        <View
          accessible
          accessibilityLabel={`Loading ${name}`}
          className="gap-3 p-4"
        >
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </View>
      )}
    </ScrollView>
  );
}
