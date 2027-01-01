import type { Book, BookView, ListBooks } from '@personal-assistant/api-client';
import {
  formatDate,
  groupByYear,
  placeOptions,
  ratingOptions,
  UP_NEXT_MAX,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { BookCover } from '@/components/book-cover';
import { statusOptions } from '@/components/book-fields';
import { describeBook } from '@/components/book-row';
import { ItemList } from '@/components/item-list';
import { OptionProperty } from '@/components/row-property';
import { RowTitle } from '@/components/row-title';
import { ScrollRow } from '@/components/scroll-row';
import { Stars } from '@/components/stars';
import { RowPressable } from '@/components/ui/row-pressable';
import { Text } from '@/components/ui/text';
import { useBookChanges } from '@/hooks/use-book-changes';
import {
  usePagedList,
  useSavedList,
  type PagedList,
} from '@/hooks/use-paged-list';
import { areasQuery, bookPages, booksQuery } from '@/lib/api';
import { cn } from '@/lib/utils';

// The ways of showing books other than as rows, which `BookRow` does.

const useOpenBook = () => {
  const router = useRouter();
  return (id: string) =>
    router.navigate({ pathname: '/books/[id]', params: { id } });
};

/** What is being read, which there is rarely much of, with a large cover. */
export function ReadingCard({ book: saved }: { book: Book }) {
  const { book, change } = useBookChanges(saved);
  const open = useOpenBook();
  const areas = useQuery(areasQuery);
  const areaNames = placeOptions(areas.data ?? [], book.areaIds)
    .filter(({ value }) => book.areaIds.includes(value))
    .map(({ label }) => label)
    .join(', ');
  return (
    <RowPressable
      accessibilityLabel={describeBook(book)}
      onPress={() => open(book.id)}
      className="flex-row gap-4 border-b border-border bg-background p-4"
    >
      <BookCover book={book} width={96} />
      <View className="flex-1">
        <RowTitle
          title={book.title}
          description={book.description}
          className="text-lg leading-6"
        />
        {book.author && (
          <Text className="text-sm text-muted-foreground">{book.author}</Text>
        )}
        {book.startDate && (
          <Text className="text-sm text-muted-foreground">
            Started {formatDate(book.startDate)}
          </Text>
        )}
        <View className="mt-auto flex-row flex-wrap items-center gap-x-3">
          <OptionProperty
            label="Status"
            itemName={book.title}
            value={book.status}
            options={statusOptions}
            quiet="reading"
            onChange={(status) => change({ status }, 'status')}
          />
          {areaNames !== '' && (
            <Text className="shrink text-sm text-muted-foreground">
              {areaNames}
            </Text>
          )}
        </View>
      </View>
    </RowPressable>
  );
}

/** The newest books to read, for choosing one. Nothing while there are none. */
export function UpNext({ areaId }: { areaId?: string }) {
  const open = useOpenBook();
  const view = 'want_to_read';
  // The copy has every area's books.
  const saved = useSavedList(booksQuery({ view }));
  const { data } = usePagedList(
    bookPages({ view, areaId }),
    saved && {
      ...saved,
      items: saved.items.filter(
        ({ areaIds }) => !areaId || areaIds.includes(areaId),
      ),
    },
  );
  if (!data?.items.length) return null;
  return (
    <View role="region" aria-label="Up next" className="gap-3 pt-2 pb-2">
      <Text role="heading" className="px-4 text-lg font-semibold">
        Up next
      </Text>
      <ScrollRow contentContainerClassName="items-end gap-3 px-4 pb-2">
        {data.items.slice(0, UP_NEXT_MAX).map((book) => (
          <CoverButton key={book.id} book={book} onPress={() => open(book.id)}>
            <BookCover book={book} width={84} />
          </CoverButton>
        ))}
      </ScrollRow>
    </View>
  );
}

/** Says what its cover shows, because nothing else names the book. */
const CoverButton = ({
  book: { title, author, rating },
  onPress,
  children,
}: {
  book: Book;
  onPress: () => void;
  children: React.ReactNode;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={[
      title,
      author && `by ${author}`,
      ratingOptions.find(({ value }) => value === rating)?.spokenLabel,
    ]
      .filter(Boolean)
      .join(', ')}
    unstable_pressDelay={80}
    className="active:opacity-70"
    onPress={onPress}
  >
    {children}
  </Pressable>
);

const GAP = 14;
/** Around the covers, on both sides together. */
const PADDING = 32;
/** Three fit across a phone, and more when it is on its side. */
const WIDTH_MIN = 110;

/** Books as their covers, by the year they were finished where that is known. */
export function CoverGrid({
  query,
  list,
  empty,
}: {
  query: ListBooks & { view: BookView };
  list: PagedList<Book>;
  empty: string;
}) {
  const open = useOpenBook();
  const space = useWindowDimensions().width - PADDING + GAP;
  const columns = Math.max(3, Math.floor(space / (WIDTH_MIN + GAP)));
  const width = space / columns - GAP;
  // Another sort would split the years up.
  const hasYears = query.view === 'read' && !query.sort;
  const { data } = list;
  return (
    <ItemList
      key="covers"
      item="book"
      list={{
        ...list,
        data: data && { ...data, items: toRows(data.items, columns, hasYears) },
      }}
      empty={empty}
    >
      {({ year, books }) => (
        <View className="px-4">
          {year && (
            <Text role="heading" className="pt-5 text-lg font-semibold">
              {year}
            </Text>
          )}
          {/* Covers stand on the same line, whatever their shapes. */}
          <View
            style={{ gap: GAP }}
            className={cn('flex-row items-end', year ? 'pt-3' : 'pt-4')}
          >
            {books.map((book) => (
              <CoverButton
                key={book.id}
                book={book}
                onPress={() => open(book.id)}
              >
                <View style={{ width }} className="gap-1">
                  <BookCover book={book} width={width} />
                  {book.rating !== null && (
                    <Stars count={book.rating} className="text-sm leading-5" />
                  )}
                </View>
              </CoverButton>
            ))}
          </View>
        </View>
      )}
    </ItemList>
  );
}

/** Puts as many books as fit beside each other in each row of the list. */
function toRows(books: Book[], columns: number, hasYears: boolean) {
  const groups = hasYears
    ? groupByYear(books)
    : [{ label: undefined, items: books }];
  return groups.flatMap(({ label, items }) =>
    Array.from({ length: Math.ceil(items.length / columns) }, (_, row) => ({
      // Not from a book, or a new one would replace every row after it.
      id: `${label ?? 'all'}-${row}`,
      year: row === 0 ? label : undefined,
      books: items.slice(row * columns, (row + 1) * columns),
    })),
  );
}
