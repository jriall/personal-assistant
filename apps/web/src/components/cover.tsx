'use client';

import type {
  Cover as ItemCover,
  CoverItemType,
  CoverLink,
} from '@personal-assistant/api-client';
import {
  checkImageFile,
  COVER_QUESTIONS,
  COVER_WARNING,
  dragCover,
  stepCover,
} from '@personal-assistant/shared';
import {
  ImageIcon,
  LoaderCircleIcon,
  MoveVerticalIcon,
  XIcon,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { FailedUploads } from '@/components/failed-uploads';
import { LoadError } from '@/components/load-error';
import { Picture } from '@/components/picture';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useCoverLink,
  useCoverUploads,
  useMoveCover,
  useRemoveCover,
} from '@/hooks/use-covers';
import { IMAGE_ACCEPT } from '@/hooks/use-images';
import { cn } from '@/lib/utils';

/** As wide as the window, and straight below the header. */
const BAND =
  'relative -mt-6 mx-[calc(50%-50vw)] h-45 w-screen overflow-hidden bg-muted sm:-mt-8 sm:h-60';
/** In line with the rest of the page. */
const CONTROLS =
  'absolute inset-x-0 bottom-3 mx-auto flex max-w-7xl justify-end gap-2 px-4 sm:bottom-4 sm:px-6';

type Question =
  { kind: 'remove'; id: string } | { kind: 'replace'; file: File };

/**
 * The cover of an item, which can be added, replaced, moved and removed. Gives
 * the button for adding one to the line with the title, while there is none.
 */
export function Cover({
  kind,
  item,
  children,
}: {
  kind: CoverItemType;
  item: { id: string; cover: ItemCover | null };
  children: (addButton: ReactNode) => ReactNode;
}) {
  const { cover } = item;
  const uploads = useCoverUploads(kind, item.id);
  const removal = useRemoveCover(kind);
  const move = useMoveCover(kind);
  const { query, refresh } = useCoverLink(cover);
  const [isMoving, setIsMoving] = useState(false);
  // Kept while the question closes, so that its words do not change.
  const [question, setQuestion] = useState<Question>();
  const [isAsking, setIsAsking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const changeButton = useRef<HTMLButtonElement>(null);
  const moveButton = useRef<HTMLButtonElement>(null);

  const isAdding = uploads.waiting.length > 0;
  const choose = () => !isAdding && input.current?.click();
  const ask = (next: Question) => {
    setQuestion(next);
    setIsAsking(true);
  };
  function add(file: File) {
    // Choosing another file is instead of trying the last one again.
    uploads.failed.forEach(({ id }) => uploads.remove(id));
    uploads.add([file]);
  }
  function confirm() {
    if (question?.kind === 'replace') {
      add(question.file);
      setIsAsking(false);
    } else if (question && !removal.isPending) {
      removal.mutate(question.id, { onSuccess: () => setIsAsking(false) });
    }
  }

  const words = COVER_QUESTIONS[question?.kind ?? 'remove'];
  const savedPosition =
    move.isPending && move.variables.id === cover?.id
      ? move.variables.position
      : (cover?.position ?? 50);

  return (
    <>
      {(cover || isAdding) && (
        <section aria-label="Cover" className={cn('group/cover', BAND)}>
          {cover && isMoving ? (
            <MoveCover
              key={cover.id}
              cover={cover}
              link={query.data}
              start={savedPosition}
              onFail={refresh}
              onSave={(position) => {
                if (position !== savedPosition) {
                  move.mutate({ id: cover.id, position });
                }
              }}
              onClose={() => {
                // So that the button is back before it gets focus.
                flushSync(() => setIsMoving(false));
                moveButton.current?.focus();
              }}
            />
          ) : (
            cover && (
              <>
                <CoverPicture
                  key={cover.id}
                  cover={cover}
                  link={query.data}
                  position={savedPosition}
                  onFail={refresh}
                />
                <div
                  className={cn(
                    CONTROLS,
                    'transition-opacity pointer-fine:opacity-0 pointer-fine:group-has-focus-visible/cover:opacity-100 pointer-fine:group-hover/cover:opacity-100',
                  )}
                >
                  <CoverButton
                    ref={moveButton}
                    aria-disabled={isAdding}
                    onClick={() => !isAdding && setIsMoving(true)}
                  >
                    <MoveVerticalIcon />
                    Reposition
                  </CoverButton>
                  <CoverButton
                    ref={changeButton}
                    aria-label="Change cover"
                    aria-disabled={isAdding}
                    onClick={choose}
                  >
                    <ImageIcon />
                    Change
                  </CoverButton>
                  <CoverButton
                    aria-label="Remove cover"
                    aria-disabled={isAdding}
                    onClick={() =>
                      !isAdding && ask({ kind: 'remove', id: cover.id })
                    }
                  >
                    <XIcon />
                    Remove
                  </CoverButton>
                </div>
              </>
            )
          )}
          {isAdding && (
            <div
              role="status"
              aria-label="Adding cover"
              className="pointer-events-none absolute inset-0 grid place-items-center"
            >
              <span className="rounded-full bg-background/90 p-2">
                <LoaderCircleIcon className="animate-spin text-muted-foreground" />
              </span>
            </div>
          )}
        </section>
      )}
      {cover && query.error && (
        <LoadError title="Could not load the cover" queries={[query]} />
      )}
      {uploads.failed.length > 0 && (
        <div>
          <FailedUploads uploads={uploads} />
        </div>
      )}
      {children(
        !cover && (
          <Button
            ref={addButton}
            variant="ghost"
            // Only the icon on a phone, as for archiving.
            className="text-muted-foreground max-sm:min-w-11 max-sm:[&_svg]:size-5"
            // Disabling it would lose keyboard focus.
            aria-disabled={isAdding}
            onClick={choose}
          >
            <ImageIcon />
            <span className="max-sm:sr-only">Add cover</span>
          </Button>
        ),
      )}
      <input
        ref={input}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        onChange={({ target }) => {
          const file = target.files?.[0];
          // Otherwise choosing the same file again would do nothing.
          target.value = '';
          if (!file) return;
          // One that cannot be used replaces nothing, so there is no question.
          if (cover && canUse(file)) ask({ kind: 'replace', file });
          else add(file);
        }}
      />
      <Dialog open={isAsking} onOpenChange={setIsAsking}>
        <DialogContent
          role="alertdialog"
          showCloseButton={false}
          // The button that opened it goes with the cover.
          finalFocus={() => changeButton.current ?? addButton.current}
        >
          <DialogHeader>
            <DialogTitle>{words.title}</DialogTitle>
            <DialogDescription>{COVER_WARNING}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <Button
              variant="destructive"
              aria-disabled={removal.isPending}
              onClick={confirm}
            >
              {words.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function canUse(file: File) {
  try {
    checkImageFile(file);
    return true;
  } catch {
    return false;
  }
}

/** Solid, because it is on top of a photo. Without its icon on a phone. */
const CoverButton = (props: ComponentProps<typeof Button>) => (
  <Button
    variant="secondary"
    className="bg-background/90 hover:bg-background max-sm:[&_svg]:hidden"
    {...props}
  />
);

/** The longest side of the smaller copy. */
const SMALL_SIDE = 1280;

/** Has no description, because it is only for show. */
function CoverPicture({
  cover: { width, height },
  link,
  position,
  onFail,
}: {
  cover: ItemCover;
  link: CoverLink | undefined;
  position: number;
  onFail: () => void;
}) {
  const smallWidth = Math.round(
    width * Math.min(1, SMALL_SIDE / Math.max(width, height)),
  );
  return (
    <Picture
      src={link?.url}
      // A phone only needs the smaller copy.
      srcSet={
        link && `${link.thumbnailUrl} ${smallWidth}w, ${link.url} ${width}w`
      }
      sizes="100vw"
      alt=""
      draggable={false}
      onFail={onFail}
      fadesIn
      className="size-full object-cover"
      style={{ objectPosition: `50% ${position}%` }}
    />
  );
}

/** Moves the cover up or down, by dragging or with the keyboard. */
function MoveCover({
  cover,
  link,
  start,
  onFail,
  onSave,
  onClose,
}: {
  cover: ItemCover;
  link: CoverLink | undefined;
  start: number;
  onFail: () => void;
  onSave: (position: number) => void;
  onClose: () => void;
}) {
  const [position, setPosition] = useState(start);
  const drag = useRef<{ y: number; position: number }>(null);
  const handle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    handle.current?.focus();
  }, []);

  const save = () => {
    onSave(position);
    onClose();
  };
  function onKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowUp: stepCover(position, -1),
      ArrowDown: stepCover(position, 1),
      Home: 0,
      End: 100,
    }[event.key];
    if (next !== undefined) setPosition(next);
    else if (event.key === 'Enter') save();
    else if (event.key === 'Escape') onClose();
    else return;
    // Otherwise the page would scroll too.
    event.preventDefault();
  }

  return (
    <>
      <CoverPicture
        cover={cover}
        link={link}
        position={position}
        onFail={onFail}
      />
      <div
        ref={handle}
        role="slider"
        tabIndex={0}
        aria-label="Position of the cover"
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={position}
        aria-valuetext={`${position}% from the top`}
        className="absolute inset-0 grid cursor-grab touch-none place-items-center bg-black/20 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset active:cursor-grabbing"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { y: event.clientY, position };
        }}
        onPointerMove={({ clientY, currentTarget }) => {
          const from = drag.current;
          if (!from) return;
          const space = currentTarget.getBoundingClientRect();
          setPosition(dragCover(from.position, clientY - from.y, cover, space));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={onKeyDown}
      >
        <span
          aria-hidden
          className="pointer-events-none flex items-center gap-2 rounded-full bg-background/90 px-3.5 py-2 text-sm"
        >
          <MoveVerticalIcon className="size-4" />
          <span>
            Drag to move
            <span className="pointer-coarse:hidden">
              , or use the arrow keys
            </span>
          </span>
        </span>
      </div>
      <div
        className={cn(CONTROLS, 'pointer-events-none *:pointer-events-auto')}
      >
        <CoverButton onClick={onClose}>Cancel</CoverButton>
        <Button onClick={save}>Save position</Button>
      </div>
    </>
  );
}
