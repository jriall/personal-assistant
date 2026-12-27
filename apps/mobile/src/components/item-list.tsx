import type { UseQueryResult } from '@tanstack/react-query';
import { useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { HmsSurprise } from '@/components/hms-surprise';
import { ListFooter } from '@/components/list-footer';
import { LoadError } from '@/components/load-error';
import { RefreshError } from '@/components/refresh-error';
import { Text } from '@/components/ui/text';
import type { PagedList } from '@/hooks/use-paged-list';
import { colors } from '@/lib/theme';

/** A list of tasks, projects, areas or books, and what to show when there is none. */
export function ItemList<Item extends { id: string }>({
  item,
  list,
  queries: others = [],
  empty,
  children,
}: {
  /** What the list holds. */
  item: 'task' | 'project' | 'area' | 'book';
  list: PagedList<Item>;
  /** What else the rows need. The list waits for all of them. */
  queries?: UseQueryResult[];
  empty: string;
  children: (item: Item) => ReactElement;
}) {
  // Only for a refresh that the user asked for.
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queries = [list, ...others];
  const error = queries.find((query) => query.error)?.error;
  const loaded = queries.every((query) => query.data)
    ? list.data?.items
    : undefined;

  async function refresh() {
    setIsRefreshing(true);
    await Promise.all(queries.map((query) => query.refetch()));
    setIsRefreshing(false);
  }

  return (
    <FlatList
      testID={`${item}-list`}
      data={loaded ?? []}
      keyExtractor={({ id }) => id}
      renderItem={(row) => children(row.item)}
      // Leaves room to scroll the last item clear of a + button.
      contentContainerClassName="grow pb-24"
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          colors={[colors.ring]}
          onRefresh={() => void refresh()}
        />
      }
      ListHeaderComponent={
        loaded && error ? (
          <RefreshError
            name={`your ${item}s`}
            queries={queries}
            className="px-4 py-3"
          />
        ) : undefined
      }
      ListEmptyComponent={
        loaded ? (
          <View className="grow items-center justify-center gap-4 p-6">
            <HmsSurprise />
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
            <View className="h-16 rounded-md bg-muted" />
            <View className="h-16 rounded-md bg-muted" />
            <View className="h-16 rounded-md bg-muted" />
          </View>
        )
      }
      ListFooterComponent={
        loaded ? (
          <ListFooter item={item} list={list} className="px-4 py-3" />
        ) : undefined
      }
    />
  );
}
