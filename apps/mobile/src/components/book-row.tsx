import type { Book } from '@personal-assistant/api-client';
import {
  bookStatusColors,
  bookStatusLabels,
  formatDate,
  ratingOptions,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Pill } from '@/components/pill';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { Text } from '@/components/ui/text';

/** A book, which opens when tapped. */
export function BookRow({ book }: { book: Book }) {
  const router = useRouter();
  // Undefined for a value added to the API after this app was built.
  const status: string | undefined = bookStatusLabels[book.status];
  const rating = ratingOptions.find(({ value }) => value === book.rating);
  const date = book.finishDate
    ? `Finished ${formatDate(book.finishDate)}`
    : book.startDate && `Started ${formatDate(book.startDate)}`;
  return (
    <Pressable
      role="button"
      accessibilityLabel={[
        book.title,
        book.author && `by ${book.author}`,
        status,
        rating?.spokenLabel,
        date,
        descriptionLabel(book.description),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() =>
        router.navigate({ pathname: '/books/[id]', params: { id: book.id } })
      }
      className="min-h-12 justify-center gap-1 border-b border-border bg-background px-4 py-2"
    >
      <RowTitle title={book.title} description={book.description} />
      {book.author && (
        <Text className="text-sm text-muted-foreground">{book.author}</Text>
      )}
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {status && (
          <Pill color={bookStatusColors[book.status]} label={status} />
        )}
        {rating && <Text className="text-sm">{rating.label}</Text>}
        {date && <Text className="text-sm text-muted-foreground">{date}</Text>}
      </View>
    </Pressable>
  );
}
