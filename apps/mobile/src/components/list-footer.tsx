import { countLabel, errorMessage } from '@personal-assistant/shared';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { PagedList } from '@/hooks/use-paged-list';
import { cn } from '@/lib/utils';

/** How many items there are in all, and a button if some are not shown yet. */
export function ListFooter({
  item,
  list: { data, isPartial, loadMoreError, isLoadingMore, loadMore },
  className,
}: {
  /** What the list holds. */
  item: string;
  list: Pick<
    PagedList<{ id: string }>,
    'data' | 'isPartial' | 'loadMoreError' | 'isLoadingMore' | 'loadMore'
  >;
  className?: string;
}) {
  if (!data?.items.length) return null;
  return (
    <View className={cn('gap-3', className)}>
      {loadMoreError && (
        <Text role="alert" className="text-sm text-destructive">
          Could not load more {item}s. {errorMessage(loadMoreError)}
        </Text>
      )}
      <View className="flex-row items-center gap-3">
        {/* The number of missing items is not known. */}
        {!isPartial && (
          <Text className="text-sm text-muted-foreground">
            {countLabel(data.total, item)}
          </Text>
        )}
        {data.hasMore && (
          <Button
            variant="secondary"
            className="ml-auto"
            disabled={isLoadingMore}
            onPress={() => void loadMore()}
          >
            <Text>{isLoadingMore ? 'Loading…' : 'Load More'}</Text>
          </Button>
        )}
      </View>
    </View>
  );
}
