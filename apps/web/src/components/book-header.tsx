import type { Book } from '@personal-assistant/api-client';
import { ChevronLeftIcon, LoaderCircleIcon, PencilIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArchiveBookButton,
  AuthorCell,
  BookRatingStars,
  BookStatusButtons,
  BookTitleCell,
} from '@/components/book-cells';
import { BookCover } from '@/components/book-cover';
import { BookCoverDialog } from '@/components/book-cover-dialog';
import { CoverQuestion } from '@/components/cover';
import { FailedUploads } from '@/components/failed-uploads';
import { Button } from '@/components/ui/button';
import { useCoverChoices } from '@/hooks/use-book-covers';
import { useCoverEditor } from '@/hooks/use-cover-editor';
import { useSmallCoverLink } from '@/hooks/use-covers';
import { isOwnPhoto } from '@personal-assistant/shared';

const onPicture = 'bg-background/90 hover:bg-background';

/**
 * The top of a book's page. On a wide screen, the cover starts in a band of its
 * own colours and ends beside the title. On a phone, all of it is in the band.
 */
export function BookHeader({ book }: { book: Book }) {
  const [isChoosing, setIsChoosing] = useState(false);
  const choices = useCoverChoices(book, isChoosing);
  const editor = useCoverEditor('book', book, {
    asksFirst: isOwnPhoto(book.cover, choices.current),
  });

  return (
    <header className="relative -mt-6 sm:-mt-8">
      <div className="wide:flex wide:gap-10 wide:pt-18">
        <div className="relative flex justify-center pt-6 pb-5 wide:static wide:shrink-0 wide:p-0">
          <Backdrop book={book} />
          <div className="relative wide:self-start">
            <BookCover book={book} isLarge className="w-37 wide:w-54" />
            {editor.isAdding && (
              <span
                role="status"
                aria-label="Adding cover"
                className="absolute inset-0 m-auto size-fit rounded-full bg-background/90 p-2"
              >
                <LoaderCircleIcon className="animate-spin text-muted-foreground" />
              </span>
            )}
            <ChangeCoverButton
              className="right-0.5 max-wide:hidden"
              onClick={() => setIsChoosing(true)}
            />
          </div>
          <ChangeCoverButton
            className="-right-2.5 wide:hidden"
            onClick={() => setIsChoosing(true)}
          />
        </div>
        <Button
          render={<Link href="/books" />}
          nativeButton={false}
          variant="secondary"
          className={`absolute top-3 left-0 wide:top-5 ${onPicture}`}
        >
          <ChevronLeftIcon />
          Books
        </Button>
        <div className="flex min-w-0 flex-1 flex-col gap-4 pt-1 wide:gap-5 wide:pt-39">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1 max-wide:flex max-wide:flex-col max-wide:items-center max-wide:text-center">
              <h1 className="max-w-full text-2xl leading-7.5 text-balance wide:text-4xl wide:leading-10.5">
                <BookTitleCell
                  book={book}
                  className="font-semibold max-wide:text-center"
                />
              </h1>
              <div className="max-w-full wide:mt-1 wide:text-lg">
                <AuthorCell
                  book={book}
                  placeholder="Add an author"
                  className="max-wide:text-center"
                />
              </div>
            </div>
            <div className="max-wide:absolute max-wide:top-3 max-wide:right-0 max-wide:rounded-lg max-wide:bg-background/90 max-sm:[&_button]:mr-0">
              <ArchiveBookButton book={book} />
            </div>
          </div>
          <div className="flex flex-col gap-4 wide:flex-row wide:flex-wrap wide:items-center wide:gap-x-7 wide:gap-y-3">
            <BookStatusButtons book={book} />
            <BookRatingStars book={book} />
          </div>
          {/* While the dialog is open, these are in there. */}
          {!isChoosing && <FailedUploads uploads={editor.uploads} />}
        </div>
      </div>
      <BookCoverDialog
        book={book}
        editor={editor}
        choices={choices}
        isOpen={isChoosing}
        onOpenChange={setIsChoosing}
      />
      <CoverQuestion editor={editor} />
    </header>
  );
}

/**
 * The cover again, too blurred to be more than its colours. Only this comes down
 * behind the text, because a cover has words of its own.
 */
function Backdrop({ book: { cover } }: { book: Book }) {
  const { query } = useSmallCoverLink(cover);
  return (
    <div
      aria-hidden
      // As wide as the window, like the covers of other pages.
      className="leaving absolute inset-y-0 left-[calc(50%-50vw)] w-screen wide:bottom-auto wide:h-50"
    >
      <div className="lag absolute inset-0 overflow-hidden bg-muted">
        {cover && query.data && (
          <img
            src={query.data}
            alt=""
            className="absolute -inset-10 size-[calc(100%+5rem)] max-w-none animate-in object-cover blur-[24px] brightness-60 saturate-115 fade-in-0 wide:-inset-15 wide:size-[calc(100%+7.5rem)] wide:blur-[40px]"
          />
        )}
        {/* Fades into the page, so that no edge shows behind the text. */}
        <div className="absolute inset-0 bg-linear-to-b from-transparent from-45% to-background to-98%" />
      </div>
    </div>
  );
}

const ChangeCoverButton = ({
  className,
  onClick,
}: {
  className: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    aria-label="Change cover"
    title="Change cover"
    // Larger than it looks, so that it is easy to tap.
    className={`group/change absolute bottom-0.5 grid size-12 place-items-center outline-none ${className}`}
    onClick={onClick}
  >
    <span
      className={`grid size-9 place-items-center rounded-full transition-colors group-hover/change:bg-background group-focus-visible/change:ring-2 group-focus-visible/change:ring-ring bg-background/90`}
    >
      <PencilIcon className="size-4" />
    </span>
  </button>
);
