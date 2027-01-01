import type { Book, Cover } from '@personal-assistant/api-client';
import { isOwnPhoto } from '@personal-assistant/shared';
import { Image as Picture } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { BookCover } from '@/components/book-cover';
import { BookCoverSheet } from '@/components/book-cover-sheet';
import {
  AddingCover,
  ChangeCoverButton,
  CoverQuestion,
  FailedCovers,
} from '@/components/cover';
import { Lagging } from '@/components/lagging';
import { useChooseCover, useCoverChoices } from '@/hooks/use-book-covers';
import { useSavedCover } from '@/hooks/use-cover';
import { useCoverEditor } from '@/hooks/use-cover-editor';
import { colors } from '@/lib/theme';

const fill = { position: 'absolute', inset: 0 } as const;

/**
 * The cover at the top of a book's page, in front of its own colours, and what
 * opens to change it. It goes first in a `FormScreen`, whose space around it
 * the colours fill.
 */
export function BookHeader({ book }: { book: Book }) {
  const [isOpen, setIsOpen] = useState(false);
  const choices = useCoverChoices(book, isOpen && book.author !== null);
  const choose = useChooseCover(book);
  const editor = useCoverEditor('book', book, {
    asksFirst: isOwnPhoto(book.cover, choices.current),
    sheet: [isOpen, setIsOpen],
  });
  return (
    <>
      <View className="-mx-4 -mt-4 items-center pt-6 pb-5">
        {/* Only this comes down behind the text, because a cover has words of
            its own. */}
        <Lagging
          aria-hidden
          style={[fill, { overflow: 'hidden', backgroundColor: colors.muted }]}
        >
          {book.cover && <Backdrop key={book.cover.id} cover={book.cover} />}
          {/* Fades into the page, so that no edge shows behind the text. */}
          <View
            style={[
              fill,
              {
                backgroundImage: `linear-gradient(to bottom, ${colors.background}00 45%, ${colors.background} 98%)`,
              },
            ]}
          />
        </Lagging>
        <BookCover book={book} width={148} isLarge />
        {(editor.isAdding || choose.isPending) && <AddingCover />}
        <ChangeCoverButton editor={editor} />
      </View>
      <FailedCovers editor={editor} />
      <BookCoverSheet
        book={book}
        editor={editor}
        choices={choices}
        choose={choose}
      />
      <CoverQuestion editor={editor} />
    </>
  );
}

/** The cover again, too blurred to be more than its colours. */
function Backdrop({ cover }: { cover: Cover }) {
  const { isMissing, source, onLoad, onError } = useSavedCover(cover);
  if (isMissing || !source) return null;
  return (
    <View testID="book-backdrop" aria-hidden style={fill}>
      <Picture
        key={source.uri}
        source={source}
        cachePolicy="disk"
        contentFit="cover"
        blurRadius={24}
        transition={150}
        style={fill}
        onLoad={onLoad}
        onError={onError}
      />
      <View style={fill} className="bg-black/40" />
    </View>
  );
}
