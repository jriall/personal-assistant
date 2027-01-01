import type { Area, Book } from '@personal-assistant/api-client';
import { AUTHOR_MAX, TITLE_MAX } from '@personal-assistant/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import {
  BookFields,
  statusOptions,
  type BookFieldValues,
} from '@/components/book-fields';
import { BookHeader } from '@/components/book-header';
import {
  DescriptionInput,
  DetailsPlaceholder,
  ItemHeader,
  LineInput,
  Properties,
  Times,
} from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { RatingStars } from '@/components/rating-stars';
import { RefreshError } from '@/components/refresh-error';
import { Segmented } from '@/components/segmented';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { useItemText } from '@/hooks/use-item-text';
import { areasQuery, bookQuery } from '@/lib/api';
import { update } from '@/lib/book-changes';
import { bookText } from '@/lib/item-text';
import { findInLists, isFromThisRun } from '@/lib/saved-lists';

export function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const book = useQuery({
    ...bookQuery(id),
    // Shown at once, and the only copy when there is no connection.
    initialData: () => findInLists(queryClient, 'books', id)?.item,
    initialDataUpdatedAt: () =>
      findInLists(queryClient, 'books', id)?.updatedAt,
  });
  const areas = useQuery(areasQuery);
  const queries = [book, areas];

  if (book.data && areas.data) {
    return (
      <BookEditor
        key={id}
        book={book.data}
        areas={areas.data}
        canEditText={isFromThisRun(book.dataUpdatedAt)}
        notice={<RefreshError name="this book" queries={queries} />}
      />
    );
  }
  return <DetailsPlaceholder kind="book" queries={queries} />;
}

/** Shows a book. Everything can be edited in place, and saves by itself. */
function BookEditor({
  book,
  areas,
  canEditText,
  notice,
}: {
  book: Book;
  areas: Area[];
  /** False for an old copy, which could replace newer text. */
  canEditText: boolean;
  notice: ReactNode;
}) {
  const title = useItemText(bookText(book.id, 'title'), book.title);
  const author = useItemText(bookText(book.id, 'author'), book.author ?? '');
  const description = useItemText(
    bookText(book.id, 'description'),
    book.description ?? '',
  );
  // What was chosen is shown while it is being saved.
  const { pending, change } = useFieldChanges<BookFieldValues>(
    (changes, property) => update(book.id, changes, property),
  );
  const values = { ...book, ...pending };
  return (
    <FormScreen>
      <ItemHeader kind="book" item={book} />
      <BookHeader book={book} />
      <View className="-mt-5 gap-4">
        {notice}
        <View>
          <LineInput
            label="Title"
            text={title}
            maxLength={TITLE_MAX}
            editable={canEditText}
            className="min-h-0 py-1 text-center text-2xl font-semibold"
            messageClassName="text-center"
          />
          <LineInput
            label="Author"
            text={author}
            maxLength={AUTHOR_MAX}
            editable={canEditText}
            autoCapitalize="words"
            placeholder="Add an author"
            className="text-center"
            messageClassName="text-center"
          />
        </View>
        <Segmented
          label="Status"
          value={values.status}
          options={statusOptions}
          isLarge
          onChange={(status) => {
            if (status !== values.status) change({ status }, 'status');
          }}
        />
        <RatingStars
          value={values.rating}
          onChange={(rating) => change({ rating }, 'rating')}
        />
        <Properties>
          <BookFields values={values} areas={areas} onChange={change} />
        </Properties>
        <DescriptionInput
          kind="book"
          item={book}
          text={description}
          editable={canEditText}
        />
        <Times item={book} />
      </View>
    </FormScreen>
  );
}
