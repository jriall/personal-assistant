'use client';

import type { Image } from '@personal-assistant/api-client';
import { IMAGE_TYPES, IMAGES_MAX } from '@personal-assistant/shared';
import { ImageOffIcon, ImagePlusIcon, LoaderCircleIcon } from 'lucide-react';
import { useRef, useState, type ComponentProps } from 'react';
import { AddFilesButton } from '@/components/add-files-button';
import { FailedUploads } from '@/components/failed-uploads';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { DescribedKind } from '@/hooks/use-description-autosave';
import {
  useDeleteImage,
  useImageLinks,
  useImageUploads,
} from '@/hooks/use-images';
import { cn } from '@/lib/utils';

// HEIC cannot be added, but can be chosen, so that a message can say why.
const ACCEPT = [...IMAGE_TYPES, '.heic', '.heif'].join();

const tile = 'size-28 overflow-hidden rounded-lg border bg-muted';

/** The images of an item, which can be opened, added and deleted. */
export function Images({
  kind,
  item,
}: {
  kind: DescribedKind;
  item: { id: string; images: Image[] };
}) {
  const { images } = item;
  const uploads = useImageUploads(kind, item.id);
  const { waiting, failed } = uploads;
  const { query, linksOf, refresh } = useImageLinks(kind, item.id, images);
  const [openId, setOpenId] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const openIndex = images.findIndex(({ id }) => id === openId);
  const openImage = images[openIndex];
  const nameOf = (index: number) => `image ${index + 1} of ${images.length}`;
  const isEmpty = images.length + waiting.length + failed.length === 0;

  return (
    <section
      aria-label="Images"
      className={cn('flex flex-col items-start gap-3', !isEmpty && 'w-full')}
    >
      {(images.length > 0 || waiting.length > 0) && (
        <ul className="flex flex-wrap gap-2">
          {images.map(({ id }, index) => (
            <li key={id}>
              <button
                type="button"
                data-image={id}
                aria-label={`Open ${nameOf(index)}`}
                onClick={() => setOpenId(id)}
                className={cn(
                  tile,
                  'block cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                )}
              >
                <Picture
                  src={linksOf(id)?.thumbnailUrl}
                  alt=""
                  onFail={refresh}
                  fadesIn
                  className="size-full object-cover"
                />
              </button>
            </li>
          ))}
          {waiting.map(({ id, file }) => (
            <li
              key={id}
              role="status"
              aria-label={`Adding ${file.name}`}
              className={cn(tile, 'grid place-items-center')}
            >
              <LoaderCircleIcon className="animate-spin text-muted-foreground" />
            </li>
          ))}
        </ul>
      )}
      {query.error && images.length > 0 && (
        <LoadError title="Could not load the images" queries={[query]} />
      )}
      <FailedUploads uploads={uploads} />
      <AddFilesButton
        ref={addButton}
        accept={ACCEPT}
        disabled={images.length >= IMAGES_MAX}
        onChoose={uploads.add}
      >
        <ImagePlusIcon />
        {images.length < IMAGES_MAX
          ? 'Add images'
          : `${IMAGES_MAX} images is the most`}
      </AddFilesButton>
      <Dialog
        open={openImage !== undefined}
        onOpenChange={(open) => !open && setOpenId(null)}
      >
        {openImage && (
          <DialogContent
            // Centred by its margins, so that the image can use the full width.
            className="inset-x-0 mx-auto w-fit translate-x-0 sm:max-w-[calc(100%-2rem)]"
            // The thumbnail that opened it may have been deleted.
            finalFocus={() =>
              document.querySelector(`[data-image="${openImage.id}"]`) ??
              addButton.current
            }
          >
            <DialogHeader>
              <DialogTitle className="first-letter:uppercase">
                {nameOf(openIndex)}
              </DialogTitle>
            </DialogHeader>
            <Picture
              src={linksOf(openImage.id)?.url}
              alt={nameOf(openIndex)}
              width={openImage.width}
              height={openImage.height}
              onFail={refresh}
              className="h-auto max-h-[75vh] w-auto max-w-full justify-self-center rounded-lg bg-muted object-contain"
            />
            {/* On the left, because notifications appear on the right. */}
            <DialogFooter className="sm:justify-start">
              <DeleteImage kind={kind} id={openImage.id} />
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}

/** Shows an icon instead when the image cannot be loaded. */
function Picture({
  src,
  onFail,
  fadesIn = false,
  ...props
}: ComponentProps<'img'> & {
  src?: string;
  onFail: () => void;
  /** Hides it until all of it has loaded, so only for a small one. */
  fadesIn?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const [hasLoaded, setHasLoaded] = useState(false);
  if (!src) return null;
  if (failedSrc === src) {
    return (
      <span
        role="img"
        aria-label="Could not load the image"
        className="grid size-full min-h-24 min-w-24 place-items-center text-muted-foreground"
      >
        <ImageOffIcon />
      </span>
    );
  }
  return (
    <img
      {...props}
      src={src}
      style={
        fadesIn
          ? { opacity: hasLoaded ? 1 : 0, transition: 'opacity 150ms' }
          : undefined
      }
      onLoad={() => setHasLoaded(true)}
      onError={() => {
        setFailedSrc(src);
        onFail();
      }}
    />
  );
}

/** Asks first, because the app cannot bring an image back. */
function DeleteImage({ kind, id }: { kind: DescribedKind; id: string }) {
  const deletion = useDeleteImage(kind);
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="destructive" />}>
        Delete
      </DialogTrigger>
      <DialogContent role="alertdialog" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Delete this image?</DialogTitle>
          <DialogDescription>This cannot be undone.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="secondary" />}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            // Disabling it would lose keyboard focus.
            aria-disabled={deletion.isPending}
            onClick={() => !deletion.isPending && deletion.mutate(id)}
          >
            Delete image
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
