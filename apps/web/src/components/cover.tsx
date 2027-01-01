'use client';

import type {
  Cover as ItemCover,
  CoverLink,
} from '@personal-assistant/api-client';
import {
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
  type ComponentProps,
  type KeyboardEvent,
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
import type { CoverEditor } from '@/hooks/use-cover-editor';
import { useCoverLink } from '@/hooks/use-covers';
import { IMAGE_ACCEPT } from '@/hooks/use-images';
import { cn } from '@/lib/utils';

/** As wide as the window, and straight below the header. */
const BAND =
  'relative leaving -mt-6 mx-[calc(50%-50vw)] h-45 w-screen sm:-mt-8 sm:h-60';
/** In line with the rest of the page. */
const CONTROLS =
  'absolute inset-x-0 bottom-3 mx-auto flex max-w-7xl justify-end gap-2 px-4 sm:bottom-4 sm:px-6';

/** Shows nothing while there is a cover, which has its own buttons. */
export const AddCoverButton = ({
  editor: { cover, isAdding, addButtonRef, openFiles },
}: {
  editor: CoverEditor;
}) =>
  !cover && (
    <Button
      ref={addButtonRef}
      variant="ghost"
      // Only the icon on a phone, as for archiving.
      className="text-muted-foreground max-sm:min-w-11 max-sm:[&_svg]:size-5"
      // Disabling it would lose keyboard focus.
      aria-disabled={isAdding}
      onClick={openFiles}
    >
      <ImageIcon />
      <span className="max-sm:sr-only">Add cover</span>
    </Button>
  );

/**
 * The cover of an item, with the buttons for changing it, and anything that went
 * wrong. Needed even while there is no cover, to add one.
 */
export function Cover({ editor }: { editor: CoverEditor }) {
  const { cover, uploads, isAdding, inputRef, addButtonRef } = editor;
  const { query, refresh } = useCoverLink(cover);
  const changeButton = useRef<HTMLButtonElement>(null);
  const moveButton = useRef<HTMLButtonElement>(null);

  return (
    <>
      {(cover || isAdding) && (
        <section aria-label="Cover" className={cn('group/cover', BAND)}>
          <div className="lag absolute inset-0 bg-muted">
            {cover && (
              <CoverPicture
                key={cover.id}
                cover={cover}
                link={query.data}
                position={editor.position}
                onFail={refresh}
              />
            )}
            {/* Fades into the page, so that no edge shows behind the text. */}
            <div className="absolute inset-x-0 bottom-0 h-[55%] bg-linear-to-t from-background" />
          </div>
          {cover && editor.isMoving ? (
            <MoveCover
              cover={cover}
              position={editor.position}
              onMove={editor.moveTo}
              onSave={editor.savePosition}
              onClose={() => {
                // So that the button is back before it gets focus.
                flushSync(editor.stopMoving);
                moveButton.current?.focus();
              }}
            />
          ) : (
            cover && (
              <div
                className={cn(
                  CONTROLS,
                  'transition-opacity pointer-fine:opacity-0 pointer-fine:group-has-focus-visible/cover:opacity-100 pointer-fine:group-hover/cover:opacity-100',
                )}
              >
                <CoverButton
                  ref={moveButton}
                  aria-disabled={isAdding}
                  onClick={editor.startMoving}
                >
                  <MoveVerticalIcon />
                  Reposition
                </CoverButton>
                <CoverButton
                  ref={changeButton}
                  aria-label="Change cover"
                  aria-disabled={isAdding}
                  onClick={editor.openFiles}
                >
                  <ImageIcon />
                  Change
                </CoverButton>
                <CoverButton
                  aria-label="Remove cover"
                  aria-disabled={isAdding}
                  onClick={editor.remove}
                >
                  <XIcon />
                  Remove
                </CoverButton>
              </div>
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
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        onChange={({ target }) => {
          const file = target.files?.[0];
          // Otherwise choosing the same file again would do nothing.
          target.value = '';
          if (file) editor.choose(file);
        }}
      />
      <CoverQuestion
        editor={editor}
        // The button that opened it goes with the cover.
        finalFocus={() => changeButton.current ?? addButtonRef.current}
      />
    </>
  );
}

/** Asks before replacing or removing a cover, which cannot be undone. */
export function CoverQuestion({
  editor: { question, isAsking, setIsAsking, isRemoving, confirm },
  finalFocus,
}: {
  editor: CoverEditor;
  /** Where to go instead of back to the button, if that may have gone. */
  finalFocus?: () => HTMLElement | null;
}) {
  const words = COVER_QUESTIONS[question];
  return (
    <Dialog open={isAsking} onOpenChange={setIsAsking}>
      <DialogContent
        role="alertdialog"
        showCloseButton={false}
        finalFocus={finalFocus}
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
            aria-disabled={isRemoving}
            onClick={confirm}
          >
            {words.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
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
  position,
  onMove,
  onSave,
  onClose,
}: {
  cover: ItemCover;
  position: number;
  onMove: (position: number) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const drag = useRef<{ y: number; position: number }>(null);
  const handle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    handle.current?.focus();
  }, []);

  const save = () => {
    onSave();
    onClose();
  };
  function onKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowUp: stepCover(position, -1),
      ArrowDown: stepCover(position, 1),
      Home: 0,
      End: 100,
    }[event.key];
    if (next !== undefined) onMove(next);
    else if (event.key === 'Enter') save();
    else if (event.key === 'Escape') onClose();
    else return;
    // Otherwise the page would scroll too.
    event.preventDefault();
  }

  return (
    <>
      <div
        ref={handle}
        role="slider"
        tabIndex={0}
        aria-label="Position of the cover"
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position)}
        aria-valuetext={`${Math.round(position)}% from the top`}
        className="absolute inset-0 grid cursor-grab touch-none place-items-center bg-black/20 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset active:cursor-grabbing"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { y: event.clientY, position };
        }}
        onPointerMove={({ clientY, currentTarget }) => {
          const from = drag.current;
          if (!from) return;
          const space = currentTarget.getBoundingClientRect();
          onMove(dragCover(from.position, clientY - from.y, cover, space));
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
