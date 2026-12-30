import { PlusIcon } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { ListFooter } from '@/components/list-footer';
import { ListRow } from '@/components/list-row';
import { LoadError } from '@/components/load-error';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useNewIds } from '@/hooks/use-new-ids';
import type { PagedList } from '@/hooks/use-paged-list';
import { slide } from '@/lib/motion';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const titles = {
  task: 'Tasks',
  'recurring task': 'Recurring tasks',
  project: 'Projects',
  book: 'Books',
  note: 'Notes',
};

/** A heading and list within the screen of a project or area. */
export function ItemSection<Item extends { id: string }>({
  item,
  title = titles[item],
  list,
  empty,
  above,
  note,
  filterControl,
  sortControl,
  onAdd,
  children,
}: {
  /** What the list holds. */
  item: keyof typeof titles;
  title?: string;
  list: PagedList<Item>;
  empty: string;
  /** Rows above the others, which mean that the list is not empty. */
  above?: ReactElement;
  /** Shown beneath the items. */
  note?: string;
  /** Leave out if there is nothing to choose between. */
  filterControl?: ReactNode;
  /** Hidden while the list is empty. Leave out if the order is fixed. */
  sortControl?: ReactNode;
  /** Leave out if nothing can be added. */
  onAdd?: () => void;
  children: (item: Item) => ReactElement;
}) {
  const { error } = list;
  // Finding none in a partial copy means little until loading fails.
  const items =
    list.isPartial && !error && list.data?.items.length === 0
      ? undefined
      : list.data?.items;
  const newIds = useNewIds(items, list.shownKey);
  return (
    // Slides up when a section above it gets shorter.
    <Animated.View layout={slide}>
      <View role="region" aria-label={title} className="gap-2">
        <View className="flex-row items-center gap-2">
          <Text role="heading" className="flex-1 text-lg font-semibold">
            {title}
          </Text>
          {filterControl}
          {/* Kept if loading a new order fails, so that it can be changed back. */}
          {items?.length !== 0 && sortControl}
          {onAdd && (
            // Quieter than the button of a main list, because a page has
            // several.
            <Pressable
              role="button"
              accessibilityLabel={`New ${item}`}
              className="size-12 items-center justify-center rounded-full border border-border active:bg-accent"
              onPress={onAdd}
            >
              <PlusIcon size={24} color={colors.primary} />
            </Pressable>
          )}
        </View>
        {above && <View className="-mx-4 border-t border-border">{above}</View>}
        {items ? (
          <>
            {items.length === 0 ? (
              !above && <Text className="text-muted-foreground">{empty}</Text>
            ) : (
              // Rows reach the edges of the screen, as they do in the main lists.
              // A different sort replaces them at once.
              <LayoutAnimationConfig key={list.shownKey} skipExiting>
                <View
                  className={cn(
                    '-mx-4 border-border',
                    // The last row above has a line below it.
                    above ? '-mt-2' : 'border-t',
                  )}
                >
                  {items.map((row) => (
                    <ListRow
                      key={row.id}
                      isNew={newIds.includes(row.id)}
                      canSlide
                    >
                      {children(row)}
                    </ListRow>
                  ))}
                </View>
              </LayoutAnimationConfig>
            )}
            <ListFooter item={item} list={list} />
            {note && (
              <Text className="text-sm text-muted-foreground">{note}</Text>
            )}
          </>
        ) : error ? (
          <LoadError
            title={`Could not load the ${item}s`}
            error={error}
            isRetrying={list.isFetching}
            onRetry={() => void list.refetch()}
          />
        ) : (
          <View accessible accessibilityLabel={`Loading ${item}s`}>
            <Skeleton className="h-16" />
          </View>
        )}
      </View>
    </Animated.View>
  );
}
