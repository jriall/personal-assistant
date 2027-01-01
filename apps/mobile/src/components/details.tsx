import type { Attachment, Image } from '@personal-assistant/api-client';
import {
  EMPTY,
  errorMessage,
  formatTime,
  RequestError,
  type SaveStatus,
} from '@personal-assistant/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { ArchiveIcon, ArchiveRestoreIcon } from 'lucide-react-native';
import { useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, View, type TextInput } from 'react-native';
import Animated from 'react-native-reanimated';
import { Attachments } from '@/components/attachments';
import { DescriptionEditor } from '@/components/description-editor';
import { CompactFieldsContext } from '@/components/field';
import { HeaderButton } from '@/components/header-buttons';
import { Images } from '@/components/images';
import { LoadError } from '@/components/load-error';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import type { useItemText } from '@/hooks/use-item-text';
import { archiveOrRestore } from '@/lib/item-changes';
import { fadeIn } from '@/lib/motion';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

// What the screens of a single item, such as a task, have in common.

type Kind = 'task' | 'project' | 'area' | 'book' | 'note';

type TextProps = {
  text: ReturnType<typeof useItemText>;
  maxLength: number;
  editable: boolean;
};

/** For text that wraps but is one line, however long, so Enter finishes it. */
const oneLineProps = {
  multiline: true,
  submitBehavior: 'blurAndSubmit',
  returnKeyType: 'done',
} as const;
const toOneLine = (text: string) => text.replace(/\n/g, ' ');

/** The title or name of the item, edited in place. */
export const HeadingInput = ({
  label,
  text,
  maxLength,
  editable,
}: TextProps & { label: string }) => (
  // The input has space of its own below the text.
  <View className="-mb-4 gap-1">
    <Input
      {...oneLineProps}
      accessibilityLabel={label}
      editable={editable}
      className="border-transparent bg-transparent px-0 text-2xl font-semibold"
      maxLength={maxLength}
      value={text.value}
      onChangeText={(value) => text.change(toOneLine(value))}
      onBlur={text.finish}
    />
    <SaveMessage status={text.status} />
  </View>
);

/**
 * The properties of an item, with a line between them and what is below. They
 * have none between each other, so that this one stands out. They are close
 * together, to leave room for the text.
 */
export const Properties = ({ children }: { children: ReactNode }) => (
  <CompactFieldsContext value>
    <View className="border-b border-border pb-2">{children}</View>
  </CompactFieldsContext>
);

/** A row for a short text property, edited in place. It goes with `Field`s. */
export function TextRow({
  label,
  text,
  maxLength,
  editable,
}: TextProps & { label: string }) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable
      // A screen reader needs only the input, which has the same name.
      accessible={false}
      disabled={!editable}
      className="flex-row items-center gap-4"
      onPress={() => input.current?.focus()}
    >
      <Text className="w-24 text-muted-foreground">{label}</Text>
      <View className="flex-1">
        <Input
          ref={input}
          {...oneLineProps}
          accessibilityLabel={label}
          autoCapitalize="words"
          placeholder={EMPTY}
          placeholderTextColor={colors.mutedForeground}
          editable={editable}
          className="min-h-9 border-0 bg-transparent px-0 py-1"
          maxLength={maxLength}
          value={text.value}
          onChangeText={(value) => text.change(toOneLine(value))}
          onBlur={text.finish}
        />
        <SaveMessage status={text.status} className="pb-2" />
      </View>
    </Pressable>
  );
}

/** Rich text, edited in place, below the item's images and attachments. */
export const DescriptionInput = ({
  kind,
  item,
  text,
  editable,
  hasHeading = false,
}: Omit<TextProps, 'maxLength'> & {
  kind: Kind;
  item: { id: string; images: Image[]; attachments: Attachment[] };
  /** For when it follows lists that have one. */
  hasHeading?: boolean;
}) => (
  <View className="gap-4">
    {hasHeading && (
      <Text role="heading" className="text-lg font-semibold">
        Description
      </Text>
    )}
    {/* While both are empty, their buttons share a line if there is room. */}
    <View className="flex-row flex-wrap gap-x-4 gap-y-6">
      <Images kind={kind} item={item} />
      <Attachments kind={kind} item={item} />
    </View>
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

const SaveMessage = ({
  status,
  className,
}: {
  status: SaveStatus;
  className?: string;
}) => {
  if (status.state === 'failed') {
    return (
      <Text role="alert" className={cn('text-sm text-destructive', className)}>
        Couldn&apos;t save. {errorMessage(status.error)}
      </Text>
    );
  }
  if (status.state === 'idle') return null;
  const isSaved = status.state === 'saved';
  return (
    <Animated.View key={isSaved ? 'saved' : 'saving'} entering={fadeIn}>
      <Text className={cn('text-sm text-muted-foreground', className)}>
        {isSaved ? 'Saved' : 'Saving…'}
      </Text>
    </Animated.View>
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
  <View className="gap-1 border-t border-border pt-4">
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

/**
 * Puts the button that archives an item in the header, where it can be reached
 * however long the text is. The title says when the item is archived, because
 * the button has no words.
 */
export const ItemHeader = ({
  kind,
  item,
  button = <ArchiveButton kind={kind} item={item} />,
  extraButton,
}: ArchiveProps & {
  button?: ReactNode;
  /** Before the other. */
  extraButton?: ReactNode;
}) => (
  <Stack.Screen
    options={{
      title: item.archivedAt === null ? capitalise(kind) : `Archived ${kind}`,
      headerRight: () => (
        <View className="flex-row">
          {extraButton}
          {button}
        </View>
      ),
    }}
  />
);

type ArchiveProps = {
  kind: Kind | 'birthday' | 'habit';
  item: { id: string; archivedAt: string | null };
};

export function ArchiveButton({ kind, item }: ArchiveProps) {
  const { mutate, isPending } = useItemChange();
  const isArchived = item.archivedAt !== null;
  return (
    <HeaderButton
      label={isArchived ? 'Restore' : 'Archive'}
      icon={isArchived ? ArchiveRestoreIcon : ArchiveIcon}
      disabled={isPending}
      onPress={() => mutate(archiveOrRestore(kind, item))}
    />
  );
}

const capitalise = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** Shown in place of an item that has not loaded, or does not exist. */
export function DetailsPlaceholder({
  kind,
  queries,
}: {
  kind: Kind | 'recurring task' | 'birthday' | 'habit';
  queries: UseQueryResult[];
}) {
  const notFound = `${capitalise(kind)} not found`;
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
      <Skeleton className="h-12" />
      <Skeleton className="h-72" />
    </View>
  );
}
