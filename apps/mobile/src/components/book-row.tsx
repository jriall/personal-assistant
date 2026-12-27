import type { Book } from '@personal-assistant/api-client';
import {
  bookStatusColors,
  bookStatusLabels,
  formatDate,
  ratingOptions,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { LayersIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Pill } from '@/components/pill';
import { Place } from '@/components/place';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { Text } from '@/components/ui/text';

/** A book, which opens when tapped. */
export function BookRow({
  book,
  areas = [],
}: {
  book: Book;
  /** The names of its areas. Leave out where they are already clear. */
  areas?: string[];
}) {
  const router = useRouter();
  // Undefined for a value added to the API after this app was built.
  const status: string | undefined = bookStatusLabels[book.status];
  const rating = ratingOptions.find(({ value }) => value === book.rating);
  const date = book.finishDate
    ? `Finished ${formatDate(book.finishDate)}`
    : book.startDate && `Started ${formatDate(book.startDate)}`;
  const places = areas.join(', ');
  return (
    <Pressable
      role="button"
      accessibilityLabel={[
        book.title,
        book.author && `by ${book.author}`,
        status,
        rating?.spokenLabel,
        date,
        places && `in ${places}`,
        descriptionLabel(book.description),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() =>
        router.navigate({ pathname: '/books/[id]', params: { id: book.id } })
      }
      className="min-h-14 justify-center gap-1.5 border-b border-border bg-background p-4"
    >
      <RowTitle title={book.title} description={book.description} />
      {book.author && (
        <Text className="text-sm text-muted-foreground">{book.author}</Text>
      )}
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1.5">
        {status && (
          <Pill color={bookStatusColors[book.status]} label={status} />
        )}
        {rating && <Text className="text-sm">{rating.label}</Text>}
        {date && <Text className="text-sm text-muted-foreground">{date}</Text>}
        {places && <Place icon={LayersIcon} name={places} />}
      </View>
    </Pressable>
  );
}
