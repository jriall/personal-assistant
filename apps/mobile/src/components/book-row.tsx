import type { Book, BookView } from '@personal-assistant/api-client';
import {
  bookStatusLabels,
  formatDate,
  pastShortcuts,
  ratingOptions,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { BookCover } from '@/components/book-cover';
import { ratingChoices, statusOptions } from '@/components/book-fields';
import { DateProperty, OptionProperty } from '@/components/row-property';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { Stars } from '@/components/stars';
import { Text } from '@/components/ui/text';
import { RowPressable } from '@/components/ui/row-pressable';
import { useBookChanges } from '@/hooks/use-book-changes';

/** What a screen reader says for a book in a list. */
export const describeBook = (book: Book) =>
  [
    book.title,
    book.author && `by ${book.author}`,
    // Undefined for a value added to the API after this app was built.
    bookStatusLabels[book.status] as string | undefined,
    ratingOptions.find(({ value }) => value === book.rating)?.spokenLabel,
    shownDate(book)?.text,
    descriptionLabel(book.description),
  ]
    .filter(Boolean)
    .join(', ');

/** Only the latest of its dates is shown. */
const shownDate = ({ startDate, finishDate }: Book) =>
  finishDate
    ? { label: 'Finished', text: `Finished ${formatDate(finishDate)}` }
    : startDate
      ? { label: 'Started', text: `Started ${formatDate(startDate)}` }
      : null;

/** A book, which opens when tapped anywhere but on a property. */
export function BookRow({
  book: saved,
  view,
}: {
  book: Book;
  /** The list it is in, whose own status is shown without a colour. */
  view?: BookView;
}) {
  const router = useRouter();
  const { book, change } = useBookChanges(saved);
  const date = shownDate(book);
  return (
    <RowPressable
      accessibilityLabel={describeBook(book)}
      onPress={() =>
        router.navigate({ pathname: '/books/[id]', params: { id: book.id } })
      }
      className="flex-row gap-3.5 border-b border-border bg-background px-4 pt-3 pb-1"
    >
      <View className="mb-2">
        <BookCover book={book} width={64} />
      </View>
      <View className="flex-1">
        <RowTitle
          title={book.title}
          description={book.description}
          linesMax={2}
        />
        {book.author && (
          <Text className="text-sm text-muted-foreground">{book.author}</Text>
        )}
        <View className="mt-auto min-h-10 flex-row flex-wrap items-center gap-x-3">
          <OptionProperty
            label="Status"
            itemName={book.title}
            value={book.status}
            options={statusOptions}
            quiet={view}
            onChange={(status) => change({ status }, 'status')}
          />
          <OptionProperty
            label="Rating"
            itemName={book.title}
            value={book.rating}
            options={ratingChoices}
            onChange={(rating) => change({ rating }, 'rating')}
          >
            {book.rating && <Stars count={book.rating} className="text-sm" />}
          </OptionProperty>
          {date && (
            <DateProperty
              label={date.label}
              itemName={book.title}
              value={book.finishDate ?? book.startDate}
              shortcuts={pastShortcuts}
              onChange={(value) =>
                book.finishDate
                  ? change({ finishDate: value }, 'finish date')
                  : change({ startDate: value }, 'start date')
              }
            >
              <Text className="text-sm text-muted-foreground">{date.text}</Text>
            </DateProperty>
          )}
        </View>
      </View>
    </RowPressable>
  );
}
