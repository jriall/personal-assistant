import type { Cover as ItemCover } from '@personal-assistant/api-client';
import {
  COVER_QUESTIONS,
  COVER_WARNING,
  dragCover,
  errorMessage,
  stepCover,
} from '@personal-assistant/shared';
import { Image as Picture } from 'expo-image';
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
import { HeaderButton } from '@/components/header-buttons';
import { Lagging } from '@/components/lagging';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Sheet, SheetButton } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { FailedUpload, Problem } from '@/components/uploads';
import { savedAs, useCoverLink } from '@/hooks/use-cover';
import type { CoverEditor } from '@/hooks/use-cover-editor';
import { apiUrl } from '@/lib/api';
import { toSavedSource } from '@/lib/storage-source';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { Size } from '@/lib/zoom';

const fill = { position: 'absolute', inset: 0 } as const;

/** For the header. Shows nothing while there is a cover, which has its own. */
export const AddCoverButton = ({
  editor: { cover, isOffline, cannotChange, openSheet },
}: {
  editor: CoverEditor;
}) =>
  !cover && (
    <HeaderButton
      label={isOffline ? 'Connect to add a cover' : 'Add cover'}
      icon={ImageIcon}
      disabled={cannotChange}
      onPress={openSheet}
    />
  );

/**
 * The cover of an item, and what opens to change it. Needed even while there is
 * no cover, to add one. It goes first in a `FormScreen`, whose space around it
 * the cover fills.
 */
export function Cover({ editor }: { editor: CoverEditor }) {
  const { cover, isAdding, isOffline } = editor;
  /** The one on the screen, which the phone then has a copy of. */
  const [shownId, setShownId] = useState<string>();
  const isShown = cover !== null && shownId === cover.id;
  const { query, refresh } = useCoverLink(cover, isShown);

  return (
    <>
      {(cover || isAdding) && (
        <View role="region" aria-label="Cover" className="-mx-4 -mt-4 h-45">
          <Lagging
            style={[
              fill,
              { overflow: 'hidden', backgroundColor: colors.muted },
            ]}
          >
            {cover && (
              <CoverPicture
                key={cover.id}
                id={cover.id}
                link={query.data?.thumbnailUrl}
                position={editor.position}
                onShow={() => setShownId(cover.id)}
                onFail={refresh}
              />
            )}
            {/* Fades into the page, so that no edge shows behind the text. */}
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: '55%',
                backgroundImage: `linear-gradient(to top, ${colors.background}, ${colors.background}00)`,
              }}
            />
          </Lagging>
          {cover &&
            (editor.isMoving ? (
              <MoveCover
                cover={cover}
                position={editor.position}
                onMove={editor.moveTo}
                onCancel={editor.stopMoving}
                onSave={editor.savePosition}
              />
            ) : (
              <ChangeCoverButton editor={editor} />
            ))}
          {isAdding && <AddingCover />}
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
      <FailedCovers editor={editor} />
      <CoverSheet editor={editor} />
      <CoverQuestion editor={editor} />
    </>
  );
}

/** The pencil on a cover. */
export const ChangeCoverButton = ({
  editor: { isOffline, cannotChange, openSheet },
}: {
  editor: CoverEditor;
}) => (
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
    onPress={openSheet}
  >
    {/* Solid, because it is on top of a photo. */}
    <View className="size-9 items-center justify-center rounded-full bg-background/90">
      <PencilIcon size={18} color={colors.foreground} />
    </View>
  </Pressable>
);

/** On top of a cover while another is being added. */
export const AddingCover = () => (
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
);

/** The photos that could not be added, and what to do about them. */
export const FailedCovers = ({
  editor: { uploads },
}: {
  editor: CoverEditor;
}) =>
  uploads.failed.map((upload) => (
    <FailedUpload
      key={upload.id}
      title="Couldn't add cover"
      retryLabel="Retry adding cover"
      dismissLabel="Dismiss failed cover"
      error={upload.error}
      onRetry={() => uploads.retry(upload)}
      onDismiss={() => uploads.remove(upload)}
    />
  ));

/** Asks before losing a cover, because the app cannot bring it back. */
export const CoverQuestion = ({ editor }: { editor: CoverEditor }) => (
  <ConfirmDialog
    title={COVER_QUESTIONS[editor.question].title}
    description={COVER_WARNING}
    confirmLabel={COVER_QUESTIONS[editor.question].confirm}
    isOpen={editor.isAsking}
    onClose={editor.cancel}
    onConfirm={editor.confirm}
  />
);

const CoverSheet = ({ editor }: { editor: CoverEditor }) => (
  <Sheet
    title={editor.cover ? 'Cover' : 'Add a cover'}
    isOpen={editor.isSheetOpen}
    onClose={editor.closeSheet}
  >
    <SheetButton
      icon={CameraIcon}
      label="Take a photo"
      onPress={() => editor.pick('camera')}
    />
    <SheetButton
      icon={ImageIcon}
      label="Choose a photo"
      onPress={() => editor.pick('photos')}
    />
    {editor.cover && (
      <>
        <SheetButton
          icon={MoveVerticalIcon}
          label="Reposition"
          onPress={editor.startMoving}
        />
        <SheetButton
          icon={Trash2Icon}
          label="Remove cover"
          onPress={editor.remove}
        />
      </>
    )}
  </Sheet>
);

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
  const source = toSavedSource(id, savedAs(id), used, apiUrl);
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
