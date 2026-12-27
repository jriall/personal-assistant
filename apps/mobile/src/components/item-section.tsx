import type { UseQueryResult } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react-native';
import { Fragment, type ReactElement, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { LoadError } from '@/components/load-error';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

const titles = { task: 'Tasks', project: 'Projects', book: 'Books' };

/** A heading and list within the screen of a project or area. */
export function ItemSection<Item extends { id: string }>({
  item,
  items,
  query,
  empty,
  note,
  sortControl,
  onAdd,
  children,
}: {
  /** What the list holds. */
  item: 'task' | 'project' | 'book';
  /** Undefined until they have loaded. */
  items: Item[] | undefined;
  query: Pick<UseQueryResult, 'error' | 'isFetching' | 'refetch'>;
  empty: string;
  /** Shown beneath the items. */
  note?: string;
  sortControl: ReactNode;
  /** Leave out if nothing can be added. */
  onAdd?: () => void;
  children: (item: Item) => ReactElement;
}) {
  const title = titles[item];
  return (
    <View role="region" aria-label={title} className="gap-2">
      <View className="flex-row items-center gap-2">
        <Text role="heading" className="flex-1 text-lg font-semibold">
          {title}
        </Text>
        {sortControl}
        {onAdd && (
          <Pressable
            role="button"
            accessibilityLabel={`New ${item}`}
            className="size-12 items-center justify-center rounded-full bg-primary active:bg-primary/90"
            onPress={onAdd}
          >
            <PlusIcon size={24} color={colors.foreground} />
          </Pressable>
        )}
      </View>
      {items ? (
        <>
          {items.length === 0 ? (
            <Text className="text-muted-foreground">{empty}</Text>
          ) : (
            // Rows reach the edges of the screen, as they do in the main lists.
            <View className="-mx-4 border-t border-border">
              {items.map((row) => (
                <Fragment key={row.id}>{children(row)}</Fragment>
              ))}
            </View>
          )}
          {note && (
            <Text className="text-sm text-muted-foreground">{note}</Text>
          )}
        </>
      ) : query.error ? (
        <LoadError
          title={`Could not load the ${item}s`}
          error={query.error}
          isRetrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <View
          accessible
          accessibilityLabel={`Loading ${item}s`}
          className="h-16 rounded-md bg-muted"
        />
      )}
    </View>
  );
}
