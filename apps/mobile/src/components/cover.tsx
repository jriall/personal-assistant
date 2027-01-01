import type {
  CoverItemType,
  Cover as ItemCover,
} from '@personal-assistant/api-client';
import {
  COVER_QUESTIONS,
  COVER_WARNING,
  dragCover,
  errorMessage,
  stepCover,
} from '@personal-assistant/shared';
import { useMutation } from '@tanstack/react-query';
import { Image as Picture } from 'expo-image';
import { useNetworkState } from 'expo-network';
import {
  CameraIcon,
  ImageIcon,
  MoveVerticalIcon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { ItemHeader } from '@/components/details';
import { HeaderButton } from '@/components/header-buttons';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Sheet, SheetButton } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { FailedUpload, Problem } from '@/components/uploads';
import {
  useCoverLink,
  useCoverUploads,
  useMoveCover,
  useRemoveCover,
} from '@/hooks/use-cover';
import { apiUrl } from '@/lib/api';
import {
  pickImages,
  type ChosenImage,
  type ImageSource,
} from '@/lib/image-files';
import { toSavedSource } from '@/lib/storage-source';
import { deleteFile } from '@/lib/temporary-files';
import { colors } from '@/lib/theme';
import { showFailure } from '@/lib/toast';
import { cn } from '@/lib/utils';
import type { Size } from '@/lib/zoom';

const fill = { position: 'absolute', inset: 0 } as const;

type Question =
  { kind: 'remove'; id: string } | { kind: 'replace'; file: ChosenImage };

/**
 * The header of an item and, below it, its cover, which can be added, replaced,
 * moved and removed. The button for adding one is in the header. It goes first
 * in a `FormScreen`, whose space around it the cover fills.
 */
export function Cover({
  kind,
  item,
}: {
  kind: CoverItemType;
  item: { id: string; archivedAt: string | null; cover: ItemCover | null };
}) {
  const { cover } = item;
  const uploads = useCoverUploads(kind, item.id);
  const removal = useRemoveCover(kind);
  const move = useMoveCover(kind);
  /** The one on the screen, which the phone then has a copy of. */
  const [shownId, setShownId] = useState<string>();
  const isShown = cover !== null && shownId === cover.id;
  const { query, refresh } = useCoverLink(cover, isShown);
  const [isChoosing, setIsChoosing] = useState(false);
  /** Where it has been moved to, until that is saved. */
  const [moved, setMoved] = useState<number | null>(null);
  // Kept while the question fades out, so that its words do not change.
  const [question, setQuestion] = useState<Question>();
  const [isAsking, setIsAsking] = useState(false);
  // Unknown for a moment at first.
  const isOffline = useNetworkState().isConnected === false;

  const ask = (next: Question) => {
    setQuestion(next);
    setIsAsking(true);
  };
  function add(file: ChosenImage) {
    // Choosing another photo is instead of trying the last one again.
    uploads.failed.forEach(uploads.remove);
    uploads.add([file]);
  }
  const picking = useMutation({
    mutationFn: (source: ImageSource) => pickImages(source, 1),
    onSuccess: ([file]) => {
      if (!file) return;
      if (cover) ask({ kind: 'replace', file });
      else add(file);
    },
    onError: (error) => showFailure({ verb: 'add', item: 'cover' }, error),
  });
  const pick = (source: ImageSource) => {
    setIsChoosing(false);
    picking.mutate(source);
  };

  const isAdding = uploads.waiting.length > 0;
  const cannotChange =
    isOffline || isAdding || picking.isPending || removal.isPending;
  const words = COVER_QUESTIONS[question?.kind ?? 'remove'];
  const savedPosition =
    move.isPending && move.variables.id === cover?.id
      ? move.variables.position
      : (cover?.position ?? 50);

  return (
    <>
      <ItemHeader
        kind={kind}
        item={item}
        extraButton={
          !cover && (
            <HeaderButton
              label={isOffline ? 'Connect to add a cover' : 'Add cover'}
              icon={ImageIcon}
              disabled={cannotChange}
              onPress={() => setIsChoosing(true)}
            />
          )
        }
      />
      {(cover || isAdding) && (
        <View
          role="region"
          aria-label="Cover"
          className="-mx-4 -mt-4 h-45 overflow-hidden bg-muted"
        >
          {cover && (
            <CoverPicture
              key={cover.id}
              id={cover.id}
              link={query.data?.thumbnailUrl}
              position={moved ?? savedPosition}
              onShow={() => setShownId(cover.id)}
              onFail={refresh}
            />
          )}
          {cover &&
            (moved === null ? (
              <Pressable
                role="button"
                accessibilityLabel={
                  isOffline ? 'Connect to change the cover' : 'Change cover'
                }
                disabled={cannotChange}
                className={cn(
                  'absolute right-1.5 bottom-1.5 size-12 items-center justify-center active:opacity-70',
                  cannotChange && 'opacity-50',
                )}
                onPress={() => setIsChoosing(true)}
              >
                {/* Solid, because it is on top of a photo. */}
                <View className="size-9 items-center justify-center rounded-full bg-background/90">
                  <PencilIcon size={18} color={colors.foreground} />
                </View>
              </Pressable>
            ) : (
              <MoveCover
                cover={cover}
                position={moved}
                onMove={setMoved}
                onCancel={() => setMoved(null)}
                onSave={() => {
                  const position = Math.round(moved);
                  setMoved(null);
                  if (position !== savedPosition) {
                    move.mutate({ id: cover.id, position });
                  }
                }}
              />
            ))}
          {isAdding && (
            <View
              accessible
              accessibilityLabel="Adding cover"
              pointerEvents="none"
              style={fill}
              className="items-center justify-center"
            >
              <View className="rounded-full bg-background/90 p-2">
                <ActivityIndicator color={colors.ring} />
              </View>
            </View>
          )}
        </View>
      )}
      {query.error && !isShown && !isOffline && (
        <Problem
          text={`Could not load the cover. ${errorMessage(query.error)}`}
        >
          <Button
            variant="secondary"
            accessibilityLabel="Load the cover again"
            disabled={query.isFetching}
            onPress={() => void query.refetch()}
          >
            <Text>Try again</Text>
          </Button>
        </Problem>
      )}
      {uploads.failed.map((upload) => (
        <FailedUpload
          key={upload.id}
          title="Couldn't add cover"
          retryLabel="Retry adding cover"
          dismissLabel="Dismiss failed cover"
          error={upload.error}
          onRetry={() => uploads.retry(upload)}
          onDismiss={() => uploads.remove(upload)}
        />
      ))}
      <Sheet
        title={cover ? 'Cover' : 'Add a cover'}
        isOpen={isChoosing}
        onClose={() => setIsChoosing(false)}
      >
        <SheetButton
          icon={CameraIcon}
          label="Take a photo"
          onPress={() => pick('camera')}
        />
        <SheetButton
          icon={ImageIcon}
          label="Choose a photo"
          onPress={() => pick('photos')}
        />
        {cover && (
          <>
            <SheetButton
              icon={MoveVerticalIcon}
              label="Reposition"
              onPress={() => {
                setIsChoosing(false);
                setMoved(savedPosition);
              }}
            />
            <SheetButton
              icon={Trash2Icon}
              label="Remove cover"
              onPress={() => {
                setIsChoosing(false);
                ask({ kind: 'remove', id: cover.id });
              }}
            />
          </>
        )}
      </Sheet>
      <ConfirmDialog
        title={words.title}
        description={COVER_WARNING}
        confirmLabel={words.confirm}
        isOpen={isAsking}
        onClose={() => {
          setIsAsking(false);
          if (question?.kind === 'replace') deleteFile(question.file.uri);
        }}
        onConfirm={() => {
          setIsAsking(false);
          if (question?.kind === 'replace') add(question.file);
          else if (question) removal.mutate(question.id);
        }}
      />
    </>
  );
}

/** Has no description, because it is only for show. */
function CoverPicture({
  id,
  link,
  position,
  onShow,
  onFail,
}: {
  id: string;
  /** Missing until it has loaded, and without a connection. */
  link: string | undefined;
  position: number;
  onShow: () => void;
  onFail: () => void;
}) {
  // A copy on the phone stays once it is shown. Changing to its link would only
  // make it fade in again.
  const [isFromPhone, setIsFromPhone] = useState(false);
  const used = isFromPhone ? undefined : link;
  const source = toSavedSource(id, `cover-${id}`, used, apiUrl);
  return (
    <Picture
      // For the same reason as for a thumbnail: failures are reported late.
      key={source.uri}
      source={source}
      cachePolicy="disk"
      contentFit="cover"
      contentPosition={{ left: '50%', top: `${position}%` }}
      transition={150}
      style={fill}
      onLoad={() => {
        setIsFromPhone(!used);
        onShow();
      }}
      onError={() => {
        if (used) onFail();
      }}
    />
  );
}

/** Moves the cover up or down, by dragging or with a screen reader. */
function MoveCover({
  cover,
  position,
  onMove,
  onCancel,
  onSave,
}: {
  cover: ItemCover;
  position: number;
  onMove: (position: number) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const space = useRef<Size>({ width: 0, height: 0 });
  const start = useRef(position);
  const drag = usePanGesture({
    testID: 'move-cover',
    // Starts at once, or the page would scroll instead.
    minDistance: 0,
    // Only the position changes, which is a property of the picture.
    disableReanimated: true,
    onActivate: () => {
      start.current = position;
    },
    onUpdate: ({ translationY }) =>
      onMove(dragCover(start.current, translationY, cover, space.current)),
  });
  return (
    <>
      <GestureDetector gesture={drag}>
        <View
          testID="move-cover-space"
          collapsable={false}
          accessible
          role="slider"
          accessibilityLabel="Position of the cover"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.round(position),
            text: `${Math.round(position)}% from the top`,
          }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) =>
            onMove(
              stepCover(
                position,
                nativeEvent.actionName === 'increment' ? 1 : -1,
              ),
            )
          }
          style={fill}
          className="items-center justify-center bg-black/20"
          onLayout={({ nativeEvent }) => {
            space.current = nativeEvent.layout;
          }}
        >
          <View className="flex-row items-center gap-2 rounded-full bg-background/90 px-3.5 py-2">
            <MoveVerticalIcon size={16} color={colors.foreground} />
            <Text className="text-sm">Drag to move</Text>
          </View>
        </View>
      </GestureDetector>
      <View className="absolute right-3 bottom-3 flex-row gap-2">
        <Button
          variant="secondary"
          className="bg-background/90"
          onPress={onCancel}
        >
          <Text>Cancel</Text>
        </Button>
        <Button size="sm" onPress={onSave}>
          <Text>Save</Text>
        </Button>
      </View>
    </>
  );
}
