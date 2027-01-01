import type { Area, BookMatch } from '@personal-assistant/api-client';
import {
  AUTHOR_MAX,
  findBookView,
  FINDING_MATCHES,
  ifActive,
  MATCH_DELAY,
  MATCH_HINT,
  MATCHES_FAILED,
  NO_MATCH,
  statusForNewBook,
  TITLE_MAX,
  toMatchTitle,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { PenLineIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { NewBookFields, type BookFieldValues } from '@/components/book-fields';
import { BookMatchList } from '@/components/book-match-list';
import { FormScreen } from '@/components/form-screen';
import { LeaveForm } from '@/components/leave-form';
import { LoadError } from '@/components/load-error';
import { DescriptionField, TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { RowPressable } from '@/components/ui/row-pressable';
import { Text } from '@/components/ui/text';
import { useAddFirstCover, useBookMatches } from '@/hooks/use-book-covers';
import { useItemChange } from '@/hooks/use-item-change';
import { areasQuery } from '@/lib/api';
import { create } from '@/lib/book-changes';
import { colors } from '@/lib/theme';

export function NewBookScreen() {
  const areas = useQuery(areasQuery);
  if (areas.data) return <NewBook areas={areas.data} />;
  return areas.error ? (
    <LoadError
      title="Could not load your areas"
      error={areas.error}
      isRetrying={areas.isFetching}
      onRetry={() => void areas.refetch()}
    />
  ) : (
    <View className="flex-1 bg-background" />
  );
}

/** Looks for the book first, so that there is rarely a form to fill in. */
function NewBook({ areas }: { areas: Area[] }) {
  const params = useLocalSearchParams<{ status?: string; areaId?: string }>();
  const [title, setTitle] = useState('');
  const [isForm, setIsForm] = useState(false);
  const areaId = ifActive(areas, params.areaId ?? null);
  const start = {
    status: statusForNewBook(findBookView(params.status ?? null).view),
    areaIds: areaId ? [areaId] : [],
  };
  return isForm ? (
    <BookForm areas={areas} start={start} title={title} />
  ) : (
    <FindBook
      start={start}
      title={title}
      onType={setTitle}
      onFillIn={() => setIsForm(true)}
    />
  );
}

/** What a new book starts with. */
type Start = Pick<BookFieldValues, 'status' | 'areaIds'>;

function FindBook({
  start,
  title,
  onType,
  onFillIn,
}: {
  start: Start;
  title: string;
  onType: (title: string) => void;
  onFillIn: () => void;
}) {
  const router = useRouter();
  const { mutate, isPending, isSuccess } = useItemChange();
  const addFirstCover = useAddFirstCover();
  // Lags behind, so that not every letter is looked for.
  const [searched, setSearched] = useState(title);
  useEffect(() => {
    const timer = setTimeout(() => setSearched(title), MATCH_DELAY);
    return () => clearTimeout(timer);
  }, [title]);
  const query = useBookMatches(searched);
  // Those of an earlier title stay while the next is looked for.
  const matches = toMatchTitle(title) === null ? undefined : query.data;
  const message = matches
    ? matches.length > 0
      ? MATCH_HINT
      : NO_MATCH
    : query.error
      ? MATCHES_FAILED
      : query.isLoading && FINDING_MATCHES;

  function choose({ title, author, openLibraryCoverId }: BookMatch) {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    mutate(create({ ...start, title, author }), {
      onSuccess: (book) => {
        if (!book) return;
        void addFirstCover(book.id, openLibraryCoverId);
        // Going back from the book leads to the list, not here.
        router.replace({ pathname: '/books/[id]', params: { id: book.id } });
      },
    });
  }

  return (
    <FormScreen>
      <TextField
        label="Title"
        autoFocus
        maxLength={TITLE_MAX}
        value={title}
        onChangeText={onType}
        returnKeyType="next"
        onSubmitEditing={onFillIn}
      />
      <View className="-mx-4 -mt-3">
        {message && (
          <Text
            role="status"
            className="px-4 pb-2 text-sm text-muted-foreground"
          >
            {message}
          </Text>
        )}
        {matches && matches.length > 0 && (
          <BookMatchList
            matches={matches}
            disabled={isPending || isSuccess}
            onChoose={choose}
          />
        )}
        <RowPressable
          accessibilityLabel="Fill it in myself"
          disabled={isPending || isSuccess}
          className="h-16 flex-row items-center gap-3.5 px-4"
          onPress={onFillIn}
        >
          <View className="w-11 items-center">
            <PenLineIcon size={20} color={colors.mutedForeground} />
          </View>
          <Text>Fill it in myself</Text>
        </RowPressable>
      </View>
    </FormScreen>
  );
}

function BookForm({
  areas,
  start,
  title: initialTitle,
}: {
  areas: Area[];
  start: Start;
  title: string;
}) {
  const { mutate, isPending, isSuccess } = useItemChange();
  const addFirstCover = useAddFirstCover();
  const [title, setTitle] = useState(initialTitle);
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<BookFieldValues>({
    ...start,
    rating: null,
    startDate: null,
    finishDate: null,
  });

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    const { startDate, finishDate, ...others } = fields;
    mutate(
      create({
        ...others,
        title,
        author: author.trim() || null,
        description: description.trim() ? description : null,
        // The API fills in a date that is left out, but not one that is null.
        startDate: startDate ?? undefined,
        finishDate: (fields.status === 'read' && finishDate) || undefined,
      }),
      { onSuccess: (book) => book && void addFirstCover(book.id) },
    );
  }

  return (
    <FormScreen>
      <TextField
        label="Title"
        autoFocus
        maxLength={TITLE_MAX}
        value={title}
        onChangeText={setTitle}
      />
      <TextField
        label="Author"
        autoCapitalize="words"
        maxLength={AUTHOR_MAX}
        value={author}
        onChangeText={setAuthor}
      />
      <DescriptionField onChange={setDescription} />
      <NewBookFields
        values={fields}
        areas={areas}
        onChange={(changes) => setFields({ ...fields, ...changes })}
      />
      <Button
        disabled={title.trim() === '' || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? 'Creating…' : 'Create'}</Text>
      </Button>
      <LeaveForm
        item="book"
        hasText={[title, author, description].some(
          (text) => text.trim() !== '',
        )}
        isSaved={isSuccess}
      />
    </FormScreen>
  );
}
