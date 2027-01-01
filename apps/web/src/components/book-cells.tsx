'use client';

import type { Area, Book } from '@personal-assistant/api-client';
import {
  AUTHOR_MAX,
  bookStatusColors,
  bookStatusLabels,
  EMPTY,
  NONE,
  pastShortcuts,
  placeOptions,
  ratingOptions,
  TITLE_MAX,
  toOptions,
} from '@personal-assistant/shared';
import { ArchiveButton } from '@/components/archive-button';
import {
  DateCell,
  MultiSelectCell,
  SelectCell,
  TextCell,
} from '@/components/editable-cells';
import {
  useArchiveOrRestoreBook,
  useUpdateBook,
} from '@/hooks/use-book-mutations';
import { RatingStars } from '@/components/rating-stars';
import { Segmented } from '@/components/segmented';
import { currentValue } from '@/hooks/use-change';
import { cn } from '@/lib/utils';

// Each property of a book, shown and edited in place. Used by both the table
// and the book's own page, so that saving works the same in each.

type Props = { book: Book };

export function BookTitleCell({
  book,
  ...style
}: Props & { className?: string; linesMax?: string }) {
  const save = useUpdateBook(book, 'title');
  return (
    <TextCell
      label="Title"
      value={book.title}
      maxLength={TITLE_MAX}
      {...style}
      isSaving={save.isPending}
      onSave={(title, onSuccess) => save.mutate({ title }, { onSuccess })}
    />
  );
}

export function AuthorCell({
  book,
  className,
  placeholder,
}: Props & { className?: string; placeholder?: string }) {
  const save = useUpdateBook(book, 'author');
  return (
    <TextCell
      label={`Author of ${book.title}`}
      value={book.author ?? ''}
      maxLength={AUTHOR_MAX}
      // Long names are cut short, so that every row has the same height.
      className={cn(
        'max-w-[calc(100%+0.75rem)] truncate font-normal',
        className,
      )}
      placeholder={placeholder}
      isSaving={save.isPending}
      isOptional
      onSave={(author, onSuccess) =>
        save.mutate({ author: author || null }, { onSuccess })
      }
    />
  );
}

export function BookStatusCell({
  book,
  quiet,
}: Props & {
  /** The status to show without a colour, because it is usual in the list. */
  quiet?: string;
}) {
  const save = useUpdateBook(book, 'status');
  return (
    <SelectCell
      label={`Status of ${book.title}`}
      value={currentValue(save, book, 'status')}
      options={toOptions(bookStatusLabels, bookStatusColors)}
      quiet={quiet}
      onSave={(status) => save.mutate({ status })}
    />
  );
}

export function RatingCell({ book }: Props) {
  const save = useUpdateBook(book, 'rating');
  return (
    <SelectCell<number | null>
      label={`Rating of ${book.title}`}
      value={currentValue(save, book, 'rating')}
      options={[NONE, ...ratingOptions]}
      onSave={(rating) => save.mutate({ rating })}
    />
  );
}

export function StartDateCell({ book }: Props) {
  const save = useUpdateBook(book, 'start date');
  return (
    <DateCell
      label={`Start date of ${book.title}`}
      value={currentValue(save, book, 'startDate')}
      shortcuts={pastShortcuts}
      onSave={(startDate) => save.mutate({ startDate })}
    />
  );
}

export function FinishDateCell({ book }: Props) {
  const save = useUpdateBook(book, 'finish date');
  // The API only accepts one for a book that has been read.
  if (book.status !== 'read') {
    return (
      <span
        title="Added when the book is read"
        data-empty=""
        className="text-muted-foreground"
      >
        {EMPTY}
      </span>
    );
  }
  return (
    <DateCell
      label={`Finish date of ${book.title}`}
      value={currentValue(save, book, 'finishDate')}
      shortcuts={pastShortcuts}
      onSave={(finishDate) => save.mutate({ finishDate })}
    />
  );
}

export function BookAreasCell({ book, areas }: Props & { areas: Area[] }) {
  const save = useUpdateBook(book, 'areas');
  return (
    <MultiSelectCell
      label={`Areas of ${book.title}`}
      values={currentValue(save, book, 'areaIds')}
      options={placeOptions(areas, book.areaIds)}
      empty="No areas yet."
      onSave={(areaIds) => save.mutate({ areaIds })}
    />
  );
}

/** The status as buttons, on the page of a book. */
export function BookStatusButtons({ book }: Props) {
  const save = useUpdateBook(book, 'status');
  const value = currentValue(save, book, 'status');
  return (
    <Segmented
      label="Status"
      value={value}
      options={toOptions(bookStatusLabels, bookStatusColors)}
      // As wide as their words, which just fit on a small phone.
      className="auto-cols-auto"
      onChange={(status) => {
        if (status !== value) save.mutate({ status });
      }}
    />
  );
}

export function BookRatingStars({ book }: Props) {
  const save = useUpdateBook(book, 'rating');
  return (
    <RatingStars
      value={currentValue(save, book, 'rating')}
      onChange={(rating) => save.mutate({ rating })}
    />
  );
}

export const ArchiveBookButton = ({
  book,
  isIcon,
}: Props & { isIcon?: boolean }) => (
  <ArchiveButton
    name={book.title}
    isArchived={book.archivedAt !== null}
    change={useArchiveOrRestoreBook(book)}
    isIcon={isIcon}
  />
);
