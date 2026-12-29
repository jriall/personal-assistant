'use client';

import type { Image } from '@personal-assistant/api-client';
import {
  errorMessage,
  IMAGE_TYPES,
  ImageFileError,
  IMAGES_MAX,
  RequestError,
} from '@personal-assistant/shared';
import { ImageOffIcon, ImagePlusIcon, LoaderCircleIcon } from 'lucide-react';
import { useRef, useState, type ComponentProps } from 'react';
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
  type Upload,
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
  const { uploads, add, retry, remove } = useImageUploads(kind, item.id);
  const { query, linksOf, refresh } = useImageLinks(kind, item.id, images);
  const [openId, setOpenId] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const openIndex = images.findIndex(({ id }) => id === openId);
  const openImage = images[openIndex];
  const nameOf = (index: number) => `image ${index + 1} of ${images.length}`;
  const waiting = uploads.filter(({ error }) => !error);
  const failed = uploads.filter(({ error }) => error);

  return (
    <section aria-label="Images" className="flex flex-col items-start gap-3">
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
      {failed.map((upload) => (
        <FailedUpload
          key={upload.id}
          upload={upload}
          onRetry={() => retry(upload)}
          onRemove={() => remove(upload.id)}
        />
      ))}
      <Button
        ref={addButton}
        variant="ghost"
        // Quiet, because it is on every page and seldom used. Its icon is level
        // with the text around it.
        className="-ml-2.5 self-start text-muted-foreground"
        disabled={images.length >= IMAGES_MAX}
        onClick={() => input.current?.click()}
      >
        <ImagePlusIcon />
        {images.length < IMAGES_MAX
          ? 'Add images'
          : `${IMAGES_MAX} images is the most`}
      </Button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={({ target }) => {
          add([...(target.files ?? [])]);
          // Otherwise choosing the same file again would do nothing.
          target.value = '';
        }}
      />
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

function FailedUpload({
  upload: { file, error },
  onRetry,
  onRemove,
}: {
  upload: Upload;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const isBadFile =
    error instanceof ImageFileError ||
    (error instanceof RequestError && [400, 413].includes(error.status));
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <p className="text-destructive">
        {`${file.name}: ${errorMessage(error)}`}
      </p>
      {!isBadFile && (
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Retry ${file.name}`}
          onClick={onRetry}
        >
          Retry
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Dismiss ${file.name}`}
        onClick={onRemove}
      >
        Dismiss
      </Button>
    </div>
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
