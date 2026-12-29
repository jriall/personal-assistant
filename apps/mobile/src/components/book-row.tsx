import type { Book, BookView } from '@personal-assistant/api-client';
import {
  bookStatusLabels,
  formatDate,
  pastShortcuts,
  ratingOptions,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import {
  ratingChoices,
  statusOptions,
  type BookFieldValues,
} from '@/components/book-fields';
import { DateProperty, OptionProperty } from '@/components/row-property';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { Text } from '@/components/ui/text';
import { RowPressable } from '@/components/ui/row-pressable';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { updateWithUndo } from '@/lib/book-changes';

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
  // What was chosen is shown while it is being saved.
  const { pending, change } = useFieldChanges<BookFieldValues>(
    (changes, property, earlier) =>
      updateWithUndo({ ...saved, ...earlier }, changes, property),
  );
  const book = { ...saved, ...pending };
  // Undefined for a value added to the API after this app was built.
  const status: string | undefined = bookStatusLabels[book.status];
  const rating = ratingOptions.find(({ value }) => value === book.rating);
  // Only the latest of its dates is shown.
  const finished = book.finishDate && `Finished ${formatDate(book.finishDate)}`;
  const started =
    !finished && book.startDate && `Started ${formatDate(book.startDate)}`;
  return (
    <RowPressable
      accessibilityLabel={[
        book.title,
        book.author && `by ${book.author}`,
        status,
        rating?.spokenLabel,
        finished || started,
        descriptionLabel(book.description),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() =>
        router.navigate({ pathname: '/books/[id]', params: { id: book.id } })
      }
      className="border-b border-border bg-background px-4 pt-2"
    >
      <RowTitle title={book.title} description={book.description} />
      {book.author && (
        <Text className="text-sm text-muted-foreground">{book.author}</Text>
      )}
      <View className="min-h-10 flex-row flex-wrap items-center gap-x-3">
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
          onChange={(value) => change({ rating: value }, 'rating')}
        >
          <Text className="text-sm">{rating?.label}</Text>
        </OptionProperty>
        {finished && (
          <DateProperty
            label="Finished"
            itemName={book.title}
            value={book.finishDate}
            shortcuts={pastShortcuts}
            onChange={(finishDate) => change({ finishDate }, 'finish date')}
          >
            <Text className="text-sm text-muted-foreground">{finished}</Text>
          </DateProperty>
        )}
        {started && (
          <DateProperty
            label="Started"
            itemName={book.title}
            value={book.startDate}
            shortcuts={pastShortcuts}
            onChange={(startDate) => change({ startDate }, 'start date')}
          >
            <Text className="text-sm text-muted-foreground">{started}</Text>
          </DateProperty>
        )}
      </View>
    </RowPressable>
  );
}
