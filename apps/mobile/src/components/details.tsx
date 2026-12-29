import type { Image } from '@personal-assistant/api-client';
import {
  errorMessage,
  formatTime,
  RequestError,
  type SaveStatus,
} from '@personal-assistant/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { ArchiveIcon, ArchiveRestoreIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { DescriptionEditor } from '@/components/description-editor';
import { Images } from '@/components/images';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import type { useItemText } from '@/hooks/use-item-text';
import { archiveOrRestore } from '@/lib/item-changes';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

// What the screens of a single item, such as a task, have in common.

type Kind = 'task' | 'project' | 'area' | 'book' | 'note';

type TextProps = {
  text: ReturnType<typeof useItemText>;
  maxLength: number;
  editable: boolean;
};

/** The title or name of the item, edited in place. */
export const HeadingInput = ({
  label,
  text,
  maxLength,
  editable,
}: TextProps & { label: string }) => (
  <View className="gap-1">
    <Input
      multiline
      // It is one line, however long, so Enter finishes it.
      submitBehavior="blurAndSubmit"
      returnKeyType="done"
      accessibilityLabel={label}
      editable={editable}
      className="border-transparent bg-transparent px-0 text-2xl font-semibold"
      maxLength={maxLength}
      value={text.value}
      onChangeText={(value) => text.change(value.replace(/\n/g, ' '))}
      onBlur={text.finish}
    />
    <SaveMessage status={text.status} />
  </View>
);

/** A short text property, edited in place. */
export const LineInput = ({
  label,
  text,
  maxLength,
  editable,
}: TextProps & { label: string }) => (
  <View className="gap-2">
    <Text className="text-sm font-medium">{label}</Text>
    <Input
      accessibilityLabel={label}
      autoCapitalize="words"
      returnKeyType="done"
      editable={editable}
      maxLength={maxLength}
      value={text.value}
      onChangeText={text.change}
      onBlur={text.finish}
    />
    <SaveMessage status={text.status} />
  </View>
);

/** Rich text, edited in place, below the images of the item. */
export const DescriptionInput = ({
  kind,
  item,
  text,
  editable,
  hasHeading = false,
}: Omit<TextProps, 'maxLength'> & {
  kind: Kind;
  item: { id: string; images: Image[] };
  /** For when it follows lists that have one. Otherwise a line is above it. */
  hasHeading?: boolean;
}) => (
  <View className={cn('gap-2', !hasHeading && 'border-t border-border pt-6')}>
    {hasHeading && (
      <Text role="heading" className="text-lg font-semibold">
        Description
      </Text>
    )}
    <Images kind={kind} item={item} />
    <DescriptionEditor
      // The editor keeps its own text, so a change elsewhere starts a new one.
      key={text.version}
      markdown={text.value}
      editable={editable}
      onChange={text.change}
      onBlur={text.finish}
    />
    <SaveMessage status={text.status} />
  </View>
);

const SaveMessage = ({ status }: { status: SaveStatus }) => {
  if (status.state === 'failed') {
    return (
      <Text role="alert" className="text-sm text-destructive">
        Couldn&apos;t save. {errorMessage(status.error)}
      </Text>
    );
  }
  if (status.state === 'idle') return null;
  return (
    <Text className="text-sm text-muted-foreground">
      {status.state === 'saved' ? 'Saved' : 'Saving…'}
    </Text>
  );
};

/** When things happened to the item, leaving out what has not happened. */
export const Times = ({
  item,
}: {
  item: {
    createdAt: string;
    updatedAt: string;
    completedAt?: string | null;
    archivedAt: string | null;
  };
}) => (
  <View className="gap-1">
    <Time label="Created" time={item.createdAt} />
    <Time label="Updated" time={item.updatedAt} />
    <Time label="Completed" time={item.completedAt} />
    <Time label="Archived" time={item.archivedAt} />
  </View>
);

const Time = ({ label, time }: { label: string; time?: string | null }) =>
  time && (
    <Text className="text-sm text-muted-foreground">
      {label} {formatTime(time)}
    </Text>
  );

export function ArchiveButton({
  kind,
  item,
}: {
  kind: Kind | 'birthday';
  item: { id: string; archivedAt: string | null };
}) {
  const { mutate, isPending } = useItemChange();
  const isArchived = item.archivedAt !== null;
  const Icon = isArchived ? ArchiveRestoreIcon : ArchiveIcon;
  return (
    <Button
      variant="outline"
      disabled={isPending}
      onPress={() => mutate(archiveOrRestore(kind, item))}
    >
      <Icon
        size={18}
        color={isArchived ? colors.foreground : colors.destructive}
      />
      <Text className={isArchived ? undefined : 'text-destructive'}>
        {isArchived ? 'Restore' : 'Archive'}
      </Text>
    </Button>
  );
}

/** Shown in place of an item that has not loaded, or does not exist. */
export function DetailsPlaceholder({
  kind,
  queries,
}: {
  kind: Kind | 'recurring task' | 'birthday';
  queries: UseQueryResult[];
}) {
  const notFound = `${kind.charAt(0).toUpperCase()}${kind.slice(1)} not found`;
  const isFetching = queries.some((query) => query.isFetching);
  // Projects and areas are looked up in a list, which has no error of its own.
  const isMissing = !isFetching && queries.every((query) => query.data);
  const error =
    queries.find((query) => query.error)?.error ??
    (isMissing ? new RequestError(notFound, 404) : null);
  if (error) {
    return (
      <LoadError
        title={
          error instanceof RequestError && [400, 404].includes(error.status)
            ? notFound
            : `Could not load the ${kind}`
        }
        error={error}
        isRetrying={isFetching}
        onRetry={() => queries.forEach((query) => void query.refetch())}
      />
    );
  }
  return (
    <View
      accessible
      accessibilityLabel={`Loading ${kind}`}
      className="flex-1 gap-4 bg-background p-4"
    >
      <View className="h-12 rounded-md bg-muted" />
      <View className="h-72 rounded-md bg-muted" />
    </View>
  );
}
