import type { Book } from '@personal-assistant/api-client';
import { AUTHOR_HINT, COVER_HINT, NO_COVERS } from '@personal-assistant/shared';
import { useRef } from 'react';
import { BookMatchList } from '@/components/book-match-list';
import { FailedUploads } from '@/components/failed-uploads';
import { LoadError } from '@/components/load-error';
import { OpenLibraryPicture } from '@/components/open-library-picture';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useBookMatches,
  useChooseCover,
  useFillIn,
  type useCoverChoices,
} from '@/hooks/use-book-covers';
import type { CoverEditor } from '@/hooks/use-cover-editor';
import { IMAGE_ACCEPT } from '@/hooks/use-images';

/** Changes the cover of a book, or fills in who wrote it first. */
export function BookCoverDialog({
  book,
  editor,
  choices,
  isOpen,
  onOpenChange,
}: {
  book: Book;
  editor: CoverEditor;
  choices: ReturnType<typeof useCoverChoices>;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" showCloseButton={false}>
        <DialogHeader className="gap-1">
          <DialogTitle className="text-lg">Cover</DialogTitle>
          <DialogDescription>
            {book.author ? COVER_HINT : AUTHOR_HINT}
          </DialogDescription>
        </DialogHeader>
        {book.author ? (
          <CoverChoices book={book} editor={editor} choices={choices} />
        ) : (
          <AuthorMatches
            book={book}
            editor={editor}
            isOpen={isOpen}
            onDone={() => onOpenChange(false)}
          />
        )}
        <FailedUploads uploads={editor.uploads} />
        <div className="flex flex-wrap justify-end gap-2 max-sm:gap-1.5 max-sm:[&_button]:px-2">
          {book.cover && (
            <Button
              variant="ghost"
              aria-disabled={editor.isAdding || editor.isRemoving}
              onClick={editor.remove}
            >
              Remove cover
            </Button>
          )}
          <Button
            variant="secondary"
            aria-disabled={editor.isAdding}
            onClick={() => !editor.isAdding && input.current?.click()}
          >
            {editor.isAdding ? 'Uploading…' : 'Upload a photo'}
          </Button>
          <DialogClose render={<Button />}>Done</DialogClose>
        </div>
        <input
          ref={input}
          type="file"
          aria-label="Photo of the cover"
          accept={IMAGE_ACCEPT}
          hidden
          onChange={({ target }) => {
            const file = target.files?.[0];
            // Otherwise choosing the same file again would do nothing.
            target.value = '';
            if (file) editor.choose(file);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

const grid = 'grid grid-cols-4 gap-4';

function CoverChoices({
  book,
  editor,
  choices: { query, current },
}: {
  book: Book;
  editor: CoverEditor;
  choices: ReturnType<typeof useCoverChoices>;
}) {
  const choose = useChooseCover(book);
  const isBusy = choose.isPending || editor.isAdding;
  // What was chosen is marked while it is being saved.
  const marked = choose.isPending ? choose.variables : current;

  if (!query.data) {
    return query.error ? (
      <LoadError title="Could not look for covers" queries={[query]} />
    ) : (
      <div role="status" aria-label="Looking for covers" className={grid}>
        {[1, 2, 3, 4].map((place) => (
          <Skeleton key={place} className="aspect-2/3 rounded-[4px]" />
        ))}
      </div>
    );
  }
  if (query.data.items.length === 0) {
    return <p className="text-muted-foreground">{NO_COVERS}</p>;
  }
  return (
    <div role="group" aria-label="Covers" className={grid}>
      {query.data.items.map((coverId, index) => (
        <button
          key={coverId}
          type="button"
          aria-label={`Cover ${index + 1}`}
          aria-pressed={coverId === marked}
          aria-disabled={isBusy}
          className="rounded-[4px] ring-offset-2 ring-offset-popover outline-none hover:ring-2 hover:ring-border focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-primary"
          onClick={() => {
            if (isBusy || coverId === current) return;
            editor.replace(() => choose.mutate(coverId));
          }}
        >
          <OpenLibraryPicture coverId={coverId} />
        </button>
      ))}
    </div>
  );
}

/** Who may have written the book, whose title alone could be many. */
function AuthorMatches({
  book,
  editor,
  isOpen,
  onDone,
}: {
  book: Book;
  editor: CoverEditor;
  isOpen: boolean;
  onDone: () => void;
}) {
  const query = useBookMatches(book.title, isOpen);
  const fillIn = useFillIn(book);
  const matches = query.data?.filter(({ author }) => author !== null);

  if (query.error) {
    return <LoadError title="Could not look for books" queries={[query]} />;
  }
  // Never asked for while the title is too short.
  if (query.isLoading) {
    return (
      <div role="status" aria-label="Looking for books" className="space-y-3">
        <Skeleton className="h-15" />
        <Skeleton className="h-15" />
      </div>
    );
  }
  if (!matches?.length) {
    return <p className="text-muted-foreground">{NO_COVERS}</p>;
  }
  return (
    <BookMatchList
      matches={matches}
      startsWithAuthor
      disabled={fillIn.isPending || editor.isAdding}
      onChoose={(match) => {
        const save = () => fillIn.mutate(match, { onSuccess: onDone });
        // Without a cover, only the author changes.
        if (match.openLibraryCoverId === null) save();
        else editor.replace(save);
      }}
    />
  );
}
