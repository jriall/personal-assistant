import type { Image, ImageItemType } from '@personal-assistant/api-client';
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
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { Zoomable } from '@/components/zoomable';
import {
  useDeleteImage,
  useImageLinks,
  useImageUploads,
  type Upload,
} from '@/hooks/use-images';
import { apiUrl } from '@/lib/api';
import { pickImages, type ImageSource } from '@/lib/image-files';
import { toImageSource } from '@/lib/image-source';
import { colors } from '@/lib/theme';
import { showFailure } from '@/lib/toast';
import { cn } from '@/lib/utils';
import type { Size } from '@/lib/zoom';

const tile =
  'size-24 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted';
const fill = { position: 'absolute', inset: 0 } as const;

/** The images of an item, which can be opened, added and deleted. */
export function Images({
  kind,
  item,
}: {
  kind: ImageItemType;
  item: { id: string; images: Image[] };
}) {
  const { images } = item;
  const { uploads, add, retry, remove } = useImageUploads(kind, item.id);
  const { query, linksOf, refresh } = useImageLinks(kind, item.id, images);
  const [openId, setOpenId] = useState<string | null>(null);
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

  const openIndex = images.findIndex(({ id }) => id === openId);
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
            <Pressable
              key={id}
              role="button"
              accessibilityLabel={`Open ${nameOf(index)}`}
              className={tile}
              onPress={() => setOpenId(id)}
            >
              {thumbnailOf(id)}
            </Pressable>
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
            variant="outline"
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
        <SourceButton
          icon={CameraIcon}
          label="Take a photo"
          onPress={() => pick('camera')}
        />
        <SourceButton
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
          name={nameOf(openIndex)}
          link={linksOf(openImage.id)?.url}
          isLoading={query.isFetching}
          isOffline={isOffline}
          onFail={refresh}
          onClose={() => setOpenId(null)}
        />
      )}
    </View>
  );
}

const SourceButton = ({
  icon: Icon,
  label,
  onPress,
}: {
  icon: typeof CameraIcon;
  label: string;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    className="min-h-14 flex-row items-center gap-4 px-6 active:bg-accent"
    onPress={onPress}
  >
    <Icon size={20} color={colors.foreground} />
    <Text>{label}</Text>
  </Pressable>
);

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
  fit = 'cover',
}: PictureProps & { fit?: 'cover' | 'contain' }) {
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
      style={fill}
      onError={() => {
        setFailedUri(source.uri);
        if (link) onFail();
      }}
    />
  );
}

/** The whole image, over its thumbnail while it loads. */
function Viewer({
  kind,
  id,
  size,
  name,
  link,
  isLoading,
  isOffline,
  onFail,
  onClose,
}: PictureProps & {
  kind: ImageItemType;
  size: Size;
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

  return (
    <Modal
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      // Called by Android's back gesture.
      onRequestClose={onClose}
    >
      <View
        className="flex-1 bg-background"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <View className="flex-row items-center justify-between pl-4">
          <Text role="heading" className="text-lg font-semibold">
            {name.charAt(0).toUpperCase() + name.slice(1)}
          </Text>
          <Pressable
            role="button"
            accessibilityLabel="Close"
            className="size-14 items-center justify-center active:bg-accent"
            onPress={onClose}
          >
            <XIcon size={24} color={colors.foreground} />
          </Pressable>
        </View>
        <View
          accessible
          accessibilityLabel={name}
          className="flex-1 items-center justify-center"
        >
          <Zoomable image={size}>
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
        </View>
        <View className="gap-3 p-4">
          {problem && (
            <Text role="alert" className="text-center text-sm text-destructive">
              {problem}
            </Text>
          )}
          <Button
            variant="outline"
            disabled={isOffline || deletion.isPending}
            onPress={() => setIsConfirming(true)}
          >
            <Trash2Icon size={18} color={colors.destructive} />
            <Text className="text-destructive">Delete</Text>
          </Button>
        </View>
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
          variant="outline"
          accessibilityLabel="Retry adding image"
          onPress={onRetry}
        >
          <Text>Retry</Text>
        </Button>
      )}
      <Button
        variant="outline"
        accessibilityLabel="Dismiss failed image"
        onPress={onRemove}
      >
        <Text>Dismiss</Text>
      </Button>
    </Problem>
  );
}
