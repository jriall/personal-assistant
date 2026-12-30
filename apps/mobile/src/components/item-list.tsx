import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useState, type ReactElement } from 'react';
import { RefreshControl, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { Ship } from '@/components/ship';
import { ListFooter } from '@/components/list-footer';
import { ListRow } from '@/components/list-row';
import { LoadError } from '@/components/load-error';
import { NotificationStack } from '@/components/notification-stack';
import { RefreshError } from '@/components/refresh-error';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useNewIds } from '@/hooks/use-new-ids';
import type { PagedList } from '@/hooks/use-paged-list';
import { notificationsQuery } from '@/lib/api';
import { slide } from '@/lib/motion';
import { colors } from '@/lib/theme';

/** A list of items, such as tasks, and what to show when there is none. */
export function ItemList<Item extends { id: string }>({
  item,
  list,
  queries: others = [],
  empty,
  above,
  footer,
  onRefresh,
  children,
}: {
  /** What the list holds. */
  item:
    | 'task'
    | 'recurring task'
    | 'project'
    | 'area'
    | 'book'
    | 'note'
    | 'birthday'
    | 'result';
  list: PagedList<Item>;
  /** What else the rows need. The list waits for all of them. */
  queries?: UseQueryResult[];
  empty: string;
  /** Rows above the others, which mean that the list is not empty. */
  above?: ReactElement;
  /** Shown below everything else. */
  footer?: ReactElement;
  /** Refreshes what is above the list or in the footer. */
  onRefresh?: () => Promise<unknown>;
  children: (item: Item) => ReactElement;
}) {
  const queryClient = useQueryClient();
  const showsNotifications = item !== 'result';
  // Only for a refresh that the user asked for.
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queries = [list, ...others];
  const error = queries.find((query) => query.error)?.error;
  const loaded = queries.every((query) => query.data)
    ? list.data?.items
    : undefined;
  const newIds = useNewIds(loaded, list.shownKey);

  async function refresh() {
    setIsRefreshing(true);
    await Promise.all([
      ...queries.map((query) => query.refetch()),
      onRefresh?.(),
      // Not one of `queries`, because the list does not wait for these.
      showsNotifications &&
        queryClient.refetchQueries({ queryKey: notificationsQuery.queryKey }),
    ]);
    setIsRefreshing(false);
  }

  return (
    // A different filter, sort or view replaces the rows at once.
    <LayoutAnimationConfig key={list.shownKey} skipExiting>
      <Animated.FlatList
        itemLayoutAnimation={slide}
        testID={`${item}-list`}
        data={loaded ?? []}
        keyExtractor={({ id }) => id}
        renderItem={({ item: row }) => (
          <ListRow isNew={newIds.includes(row.id)}>{children(row)}</ListRow>
        )}
        // Leaves room to scroll the last item clear of a + button.
        contentContainerClassName="grow pb-24"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            colors={[colors.ring]}
            progressBackgroundColor={colors.accent}
            onRefresh={() => void refresh()}
          />
        }
        ListHeaderComponent={
          <>
            {showsNotifications && <NotificationStack />}
            {loaded && error && (
              <RefreshError
                name={`your ${item}s`}
                queries={queries}
                className="px-4 py-3"
              />
            )}
            {above}
          </>
        }
        ListEmptyComponent={
          loaded && above ? undefined : loaded ? (
            <View className="grow items-center justify-center gap-4 p-6">
              <Ship />
              <Text className="text-center text-lg text-muted-foreground">
                {empty}
              </Text>
            </View>
          ) : error ? (
            <LoadError
              title={`Could not load your ${item}s`}
              error={error}
              isRetrying={isRefreshing}
              onRetry={() => void refresh()}
            />
          ) : (
            <View
              accessible
              accessibilityLabel={`Loading ${item}s`}
              className="gap-3 p-4"
            >
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </View>
          )
        }
        ListFooterComponent={
          loaded ? (
            <>
              <ListFooter item={item} list={list} className="px-4 py-3" />
              {footer}
            </>
          ) : undefined
        }
      />
    </LayoutAnimationConfig>
  );
}
