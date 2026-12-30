import type { Image, UploadItemType } from '@personal-assistant/api-client';
import {
  errorMessage,
  ImageFileError,
  IMAGES_MAX,
  RequestError,
} from '@personal-assistant/shared';
import { useMutation } from '@tanstack/react-query';
import { Image as Picture } from 'expo-image';
import { useNetworkState } from 'expo-network';
import {
  CameraIcon,
  ImageOffIcon,
  ImagePlusIcon,
  ImagesIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  View,
  type HostInstance,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Sheet, SheetButton } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { Zoomable } from '@/components/zoomable';
import {
  useDeleteImage,
  useImageLinks,
  useImageUploads,
  type Upload,
} from '@/hooks/use-images';
import { apiUrl } from '@/lib/api';
import { growImage, placeOf, type Rect } from '@/lib/grow';
import { pickImages, type ImageSource } from '@/lib/image-files';
import { toImageSource } from '@/lib/image-source';
import { easeOut } from '@/lib/motion';
import { colors } from '@/lib/theme';
import { showFailure } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { unzoomed, type Size } from '@/lib/zoom';

const tile =
  'size-24 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted';
const fill = { position: 'absolute', inset: 0 } as const;

/** The images of an item, which can be opened, added and deleted. */
export function Images({
  kind,
  item,
}: {
  kind: UploadItemType;
  item: { id: string; images: Image[] };
}) {
  const { images } = item;
  const { uploads, add, retry, remove } = useImageUploads(kind, item.id);
  const { query, linksOf, refresh } = useImageLinks(kind, item.id, images);
  const [open, setOpen] = useState<{ id: string; from?: Rect } | null>(null);
  const [isChoosing, setIsChoosing] = useState(false);
  // Unknown for a moment at first.
  const isOffline = useNetworkState().isConnected === false;

  const space = IMAGES_MAX - images.length - uploads.length;
  const cannotAdd = isOffline
    ? 'Connect to add images'
    : space <= 0
      ? `${IMAGES_MAX} images is the most`
      : undefined;
  const hasTiles = images.length + uploads.length > 0;
  const picking = useMutation({
    mutationFn: (source: ImageSource) => pickImages(source, space),
    onSuccess: add,
    onError: (error) => showFailure({ verb: 'add', item: 'image' }, error),
  });
  const pick = (source: ImageSource) => {
    setIsChoosing(false);
    picking.mutate(source);
  };

  const openIndex = images.findIndex(({ id }) => id === open?.id);
  const openImage = images[openIndex];
  const nameOf = (index: number) => `image ${index + 1} of ${images.length}`;
  const waiting = uploads.filter(({ error }) => !error);
  const failed = uploads.filter(({ error }) => error);
  const thumbnailOf = (id: string) => (
    <Thumbnail
      id={id}
      link={linksOf(id)?.thumbnailUrl}
      isLoading={query.isFetching}
      onFail={refresh}
    />
  );

  return (
    <View className="gap-3">
      {hasTiles && (
        <View className="flex-row flex-wrap gap-2">
          {images.map(({ id }, index) => (
            <OpenTile
              key={id}
              label={`Open ${nameOf(index)}`}
              onOpen={(from) => setOpen({ id, from })}
            >
              {thumbnailOf(id)}
            </OpenTile>
          ))}
          {waiting.map(({ id }) => (
            <View
              key={id}
              accessible
              accessibilityLabel="Adding image"
              className={tile}
            >
              <ActivityIndicator color={colors.ring} />
            </View>
          ))}
          <Pressable
            role="button"
            accessibilityLabel={cannotAdd ?? 'Add images'}
            disabled={!!cannotAdd || picking.isPending}
            className={cn(
              tile,
              'border-dashed bg-transparent active:bg-accent',
              cannotAdd && 'opacity-50',
            )}
            onPress={() => setIsChoosing(true)}
          >
            <PlusIcon size={24} color={colors.mutedForeground} />
          </Pressable>
        </View>
      )}
      {query.error && images.length > 0 && !isOffline && (
        <Problem
          text={`Could not load the images. ${errorMessage(query.error)}`}
        >
          <Button
            variant="secondary"
            accessibilityLabel="Load the images again"
            disabled={query.isFetching}
            onPress={() => void query.refetch()}
          >
            <Text>Try again</Text>
          </Button>
        </Problem>
      )}
      {failed.map((upload) => (
        <FailedUpload
          key={upload.id}
          upload={upload}
          onRetry={() => retry(upload)}
          onRemove={() => remove(upload)}
        />
      ))}
      {hasTiles ? (
        cannotAdd && (
          <Text className="text-sm text-muted-foreground">{cannotAdd}</Text>
        )
      ) : (
        // Plain, because it is on every page and seldom used.
        <Pressable
          role="button"
          disabled={!!cannotAdd || picking.isPending}
          className="-my-3 min-h-12 flex-row items-center gap-2 self-start pr-4 active:bg-accent"
          onPress={() => setIsChoosing(true)}
        >
          <ImagePlusIcon size={18} color={colors.mutedForeground} />
          <Text className="text-sm text-muted-foreground">
            {cannotAdd ?? 'Add images'}
          </Text>
        </Pressable>
      )}
      <Sheet
        title="Add images"
        isOpen={isChoosing}
        onClose={() => setIsChoosing(false)}
      >
        <SheetButton
          icon={CameraIcon}
          label="Take a photo"
          onPress={() => pick('camera')}
        />
        <SheetButton
          icon={ImagesIcon}
          label="Choose photos"
          onPress={() => pick('photos')}
        />
      </Sheet>
      {openImage && (
        <Viewer
          key={openImage.id}
          kind={kind}
          id={openImage.id}
          size={openImage}
          from={open?.from}
          name={nameOf(openIndex)}
          link={linksOf(openImage.id)?.url}
          isLoading={query.isFetching}
          isOffline={isOffline}
          onFail={refresh}
          onClose={() => setOpen(null)}
        />
      )}
    </View>
  );
}

/** A thumbnail, which says where it is when it is tapped. */
function OpenTile({
  label,
  onOpen,
  children,
}: {
  label: string;
  onOpen: (from: Rect | undefined) => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HostInstance>(null);
  return (
    <Pressable
      ref={ref}
      role="button"
      accessibilityLabel={label}
      className={tile}
      onPress={() => onOpen(placeOf(ref.current))}
    >
      {children}
    </Pressable>
  );
}

type PictureProps = {
  id: string;
  /** Missing until links have loaded, and without a connection. */
  link: string | undefined;
  /** New links are on their way. */
  isLoading: boolean;
  onFail: () => void;
};

/**
 * Saved on the phone under the image's ID, so that it can be shown when its link
 * has expired or there is no connection.
 */
function Thumbnail({
  id,
  link,
  isLoading,
  onFail,
  onLoad,
  fit = 'cover',
  transition = 150,
}: PictureProps & {
  onLoad?: () => void;
  fit?: 'cover' | 'contain';
  transition?: number;
}) {
  const [failedUri, setFailedUri] = useState<string>();
  // Without a link, only the saved copy can be found: no such site can exist.
  const source = link
    ? toImageSource(link, apiUrl)
    : { uri: `https://saved.invalid/${id}` };
  if (failedUri === source.uri) {
    return isLoading ? null : (
      <ImageOffIcon size={24} color={colors.mutedForeground} />
    );
  }
  return (
    <Picture
      // Android reports failures late, so without this, not finding a saved copy
      // could be blamed on the link that has replaced it.
      key={source.uri}
      source={{ ...source, cacheKey: `thumbnail-${id}` }}
      cachePolicy="disk"
      contentFit={fit}
      transition={transition}
      style={fill}
      onLoad={onLoad}
      onError={() => {
        setFailedUri(source.uri);
        if (link) onFail();
      }}
    />
  );
}

const OPENING = 250;
/** Short, because nothing behind it can be tapped until it has gone. */
const CLOSING = 150;
/** How long to wait for the thumbnail before opening without it. */
const THUMBNAIL_WAIT = 150;

/**
 * The whole image, over its thumbnail while it loads. It grows out of the
 * thumbnail that was tapped and shrinks back into it, or only fades if there is
 * nothing to grow from.
 */
function Viewer({
  kind,
  id,
  size,
  from,
  name,
  link,
  isLoading,
  isOffline,
  onFail,
  onClose,
}: PictureProps & {
  kind: UploadItemType;
  size: Size;
  /** Where its thumbnail is. */
  from: Rect | undefined;
  name: string;
  isOffline: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const deletion = useDeleteImage(kind);
  const [isConfirming, setIsConfirming] = useState(false);
  const [shownUri, setShownUri] = useState<string>();
  const [failedUri, setFailedUri] = useState<string>();
  const source = link ? toImageSource(link, apiUrl) : undefined;
  const isShown = shownUri !== undefined;
  const hasFailed =
    !isShown && !isLoading && (!source || source.uri === failedUri);
  const problem = deletion.error
    ? `Couldn't delete image. ${errorMessage(deletion.error)}`
    : hasFailed &&
      (isOffline
        ? 'Connect to see the whole image'
        : 'Could not load the whole image');

  const isMotionReduced = useReducedMotion();
  const zoom = useSharedValue(unzoomed);
  // Unknown until it has been laid out.
  const [box, setBox] = useState<Rect>();
  // Undefined until the thumbnail has loaded, or has taken too long.
  const [grows, setGrows] = useState(from ? undefined : false);
  const [isClosing, setIsClosing] = useState(false);
  const close = () => setIsClosing(true);
  const isOpen = !isClosing && box !== undefined && grows !== undefined;
  // From 0 when it is closed to 1 when it is open.
  const progress = useSharedValue(0);
  useEffect(() => {
    // Follows the phone's reduced motion setting by itself.
    progress.set(
      withTiming(isOpen ? 1 : 0, {
        duration: isOpen ? OPENING : CLOSING,
        easing: easeOut,
      }),
    );
  }, [isOpen, progress]);
  // Timers, because an image that never opened or closed would block the app.
  useEffect(() => {
    if (grows !== undefined) return;
    const timer = setTimeout(() => setGrows(false), THUMBNAIL_WAIT);
    return () => clearTimeout(timer);
  }, [grows]);
  useEffect(() => {
    if (!isClosing) return;
    const timer = setTimeout(onClose, isMotionReduced ? 0 : CLOSING);
    return () => clearTimeout(timer);
  }, [isClosing, isMotionReduced, onClose]);

  const fade = useAnimatedStyle(() => ({ opacity: progress.get() }));
  // While it grows, the image itself is hidden behind the one that moves.
  const content = useAnimatedStyle(() => ({
    opacity: !grows ? progress.get() : progress.get() === 1 ? 1 : 0,
  }));
  const places = from && box && { from, box, image: size };
  const frame = useAnimatedStyle(() => {
    if (!places) return {};
    const { x, y, width, height } = growImage(
      progress.get(),
      places,
      zoom.get(),
    ).frame;
    return {
      opacity: progress.get() === 1 ? 0 : 1,
      left: x,
      top: y,
      width,
      height,
    };
  });
  const picture = useAnimatedStyle(() => {
    if (!places) return {};
    const { frame, picture, scale } = growImage(
      progress.get(),
      places,
      zoom.get(),
    );
    return {
      ...picture,
      transform: [
        { translateX: (frame.width - picture.width) / 2 },
        { translateY: (frame.height - picture.height) / 2 },
        { scale },
      ],
    };
  });

  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      // Called by Android's back gesture.
      onRequestClose={close}
    >
      <View
        className="flex-1"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
        pointerEvents={isClosing ? 'none' : 'auto'}
      >
        <Animated.View
          style={[fill, { backgroundColor: colors.background }, fade]}
        />
        <Animated.View
          style={fade}
          className="flex-row items-center justify-between pl-4"
        >
          <Text role="heading" className="text-lg font-semibold">
            {name.charAt(0).toUpperCase() + name.slice(1)}
          </Text>
          <Pressable
            role="button"
            accessibilityLabel="Close"
            className="size-14 items-center justify-center active:bg-accent"
            onPress={close}
          >
            <XIcon size={24} color={colors.foreground} />
          </Pressable>
        </Animated.View>
        <Animated.View
          accessible
          accessibilityLabel={name}
          testID="image-box"
          style={content}
          className="flex-1 items-center justify-center"
          onLayout={({ nativeEvent }) => setBox(nativeEvent.layout)}
        >
          <Zoomable image={size} zoom={zoom}>
            {!isShown && (
              <Thumbnail
                id={id}
                link={undefined}
                isLoading={!hasFailed}
                onFail={onFail}
                fit="contain"
              />
            )}
            {source && (
              <Picture
                source={source}
                // Never saved on the phone.
                cachePolicy="memory"
                // It would otherwise be shrunk to the screen, and blurred by
                // zooming in.
                allowDownscaling={false}
                contentFit="contain"
                style={fill}
                onLoad={() => setShownUri(source.uri)}
                onError={() => {
                  setFailedUri(source.uri);
                  onFail();
                }}
              />
            )}
          </Zoomable>
          {!isShown && !hasFailed && (
            <ActivityIndicator size="large" color={colors.ring} />
          )}
        </Animated.View>
        <Animated.View style={fade} className="gap-3 p-4">
          {problem && (
            <Text role="alert" className="text-center text-sm text-destructive">
              {problem}
            </Text>
          )}
          <Button
            variant="destructive"
            className="self-center"
            disabled={isOffline || deletion.isPending}
            onPress={() => setIsConfirming(true)}
          >
            <Trash2Icon size={16} color={colors.destructive} />
            <Text>Delete</Text>
          </Button>
        </Animated.View>
        {places && grows !== false && (
          <Animated.View
            aria-hidden
            testID="growing-image"
            pointerEvents="none"
            style={[{ position: 'absolute', overflow: 'hidden' }, frame]}
          >
            <Animated.View style={picture}>
              <Thumbnail
                id={id}
                link={undefined}
                isLoading
                transition={0}
                // It may have waited too long by then.
                onLoad={() => setGrows((current) => current ?? true)}
                onFail={onFail}
              />
            </Animated.View>
          </Animated.View>
        )}
      </View>
      <ConfirmDialog
        title="Delete this image?"
        description="This cannot be undone."
        confirmLabel="Delete image"
        isOpen={isConfirming}
        onClose={() => setIsConfirming(false)}
        onConfirm={() => {
          setIsConfirming(false);
          deletion.mutate(id);
        }}
      />
    </Modal>
  );
}

const Problem = ({
  text,
  children,
}: {
  text: string;
  children: React.ReactNode;
}) => (
  <View className="gap-2">
    <Text role="alert" className="text-sm text-destructive">
      {text}
    </Text>
    <View className="flex-row gap-2">{children}</View>
  </View>
);

function FailedUpload({
  upload: { error },
  onRetry,
  onRemove,
}: {
  upload: Upload;
  onRetry: () => void;
  onRemove: () => void;
}) {
  // The image itself is the problem, so trying again would not help.
  const isBadFile =
    error instanceof ImageFileError ||
    (error instanceof RequestError && [400, 413].includes(error.status));
  return (
    <Problem text={`Couldn't add image. ${error ? errorMessage(error) : ''}`}>
      {!isBadFile && (
        <Button
          variant="secondary"
          accessibilityLabel="Retry adding image"
          onPress={onRetry}
        >
          <Text>Retry</Text>
        </Button>
      )}
      <Button
        variant="secondary"
        accessibilityLabel="Dismiss failed image"
        onPress={onRemove}
      >
        <Text>Dismiss</Text>
      </Button>
    </Problem>
  );
}
