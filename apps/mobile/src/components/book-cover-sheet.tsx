import type { Book } from '@personal-assistant/api-client';
import {
  AUTHOR_HINT,
  COVER_HINT,
  errorMessage,
  NO_COVERS,
} from '@personal-assistant/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { CameraIcon, ImageIcon, Trash2Icon } from 'lucide-react-native';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { BookMatchList } from '@/components/book-match-list';
import { OpenLibraryPicture } from '@/components/open-library-picture';
import { Button } from '@/components/ui/button';
import { Sheet, SheetButton } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { Problem } from '@/components/uploads';
import {
  useBookMatches,
  useFillIn,
  type useChooseCover,
  type useCoverChoices,
} from '@/hooks/use-book-covers';
import type { CoverEditor } from '@/hooks/use-cover-editor';
import { colors } from '@/lib/theme';

type Props = {
  book: Book;
  editor: CoverEditor;
  choices: ReturnType<typeof useCoverChoices>;
  choose: ReturnType<typeof useChooseCover>;
};

/** Changes the cover of a book, or fills in who wrote it first. */
export const BookCoverSheet = ({ book, editor, choices, choose }: Props) => (
  <Sheet
    title="Cover"
    action={
      <Button variant="ghost" onPress={editor.closeSheet}>
        <Text>Done</Text>
      </Button>
    }
    isOpen={editor.isSheetOpen}
    onClose={editor.closeSheet}
  >
    <Text className="px-6 pb-3 text-sm text-muted-foreground">
      {book.author ? COVER_HINT : AUTHOR_HINT}
    </Text>
    {book.author ? (
      <CoverChoices
        book={book}
        editor={editor}
        choices={choices}
        choose={choose}
      />
    ) : (
      <AuthorMatches book={book} editor={editor} />
    )}
    <View className="border-t border-border pt-2">
      <SheetButton
        icon={CameraIcon}
        label="Take a photo"
        onPress={() => editor.pick('camera')}
      />
      <SheetButton
        icon={ImageIcon}
        label="Choose a photo"
        onPress={() => editor.pick('photos')}
      />
      {book.cover && (
        <SheetButton
          icon={Trash2Icon}
          label="Remove cover"
          onPress={editor.remove}
        />
      )}
    </View>
  </Sheet>
);

const COLUMNS = 4;
const GAP = 14;
/** On both sides together. */
const PADDING = 48;

function CoverChoices({ editor, choices: { query, current }, choose }: Props) {
  const space = useWindowDimensions().width - PADDING + GAP;
  const width = space / COLUMNS - GAP;
  const isBusy = choose.isPending || editor.cannotChange;
  // What was chosen is marked while it is being saved.
  const marked = choose.isPending ? choose.variables : current;
  if (query.error) {
    return <NotFound title="Could not look for covers" query={query} />;
  }
  if (query.data?.items.length === 0) return <None />;
  return (
    <View
      {...(query.data
        ? { role: 'group', 'aria-label': 'Covers' }
        : { accessible: true, accessibilityLabel: 'Looking for covers' })}
      style={{ columnGap: GAP }}
      // Leaves room above for the ring around the one in use.
      className="flex-row flex-wrap gap-y-4 px-6 pt-1.5 pb-4"
    >
      {query.data
        ? query.data.items.map((coverId, index) => {
            const isMarked = coverId === marked;
            return (
              <Pressable
                key={coverId}
                role="button"
                accessibilityLabel={`Cover ${index + 1}`}
                aria-selected={isMarked}
                disabled={isBusy}
                style={
                  isMarked && {
                    outlineStyle: 'solid',
                    outlineWidth: 4,
                    outlineOffset: 2,
                    outlineColor: colors.primary,
                  }
                }
                className="rounded-[4px] active:opacity-70"
                onPress={() => {
                  if (coverId === current) return;
                  editor.replace(() => choose.mutate(coverId));
                }}
              >
                <OpenLibraryPicture coverId={coverId} width={width} />
              </Pressable>
            );
          })
        : Array.from({ length: COLUMNS }, (_, index) => (
            <View key={index} style={{ width, height: width * 1.5 }}>
              <Skeleton className="flex-1" />
            </View>
          ))}
    </View>
  );
}

/** Who may have written the book, whose title alone could be many. */
function AuthorMatches({ book, editor }: Pick<Props, 'book' | 'editor'>) {
  // Only on the screen while the sheet is.
  const query = useBookMatches(book.title);
  const fillIn = useFillIn(book);
  const matches = query.data?.filter(({ author }) => author !== null);
  if (query.error) {
    return <NotFound title="Could not look for books" query={query} />;
  }
  // Never asked for while the title is too short.
  if (query.isLoading) {
    return (
      <View
        accessible
        accessibilityLabel="Looking for books"
        className="gap-3 px-6 pb-4"
      >
        <Skeleton className="h-15" />
        <Skeleton className="h-15" />
      </View>
    );
  }
  if (!matches?.length) return <None />;
  return (
    <View className="-mb-px">
      <BookMatchList
        matches={matches}
        isInSheet
        disabled={fillIn.isPending || editor.cannotChange}
        onChoose={(match) => {
          const save = () =>
            fillIn.mutate(match, { onSuccess: editor.closeSheet });
          // Without a cover, only the author changes.
          if (match.openLibraryCoverId === null) save();
          else editor.replace(save);
        }}
      />
    </View>
  );
}

const None = () => (
  <Text className="px-6 pb-4 text-muted-foreground">{NO_COVERS}</Text>
);

const NotFound = ({
  title,
  query,
}: {
  title: string;
  query: UseQueryResult;
}) => (
  <View className="px-6 pb-4">
    <Problem text={`${title}. ${errorMessage(query.error)}`}>
      <Button
        variant="secondary"
        disabled={query.isFetching}
        onPress={() => void query.refetch()}
      >
        <Text>Try again</Text>
      </Button>
    </Problem>
  </View>
);
