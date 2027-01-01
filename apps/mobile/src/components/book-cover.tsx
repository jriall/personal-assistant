import type { Book, Cover } from '@personal-assistant/api-client';
import { bookCoverShape, coverTitle } from '@personal-assistant/shared';
import { Image as Picture } from 'expo-image';
import { BookOpenIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useSavedCover } from '@/hooks/use-cover';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

type Props = {
  book: Pick<Book, 'title' | 'author' | 'cover'>;
  width: number;
  /** For its own page, where it is above the rest. */
  isLarge?: boolean;
};

/** Below this there is only room for an icon. */
const TEXT_WIDTH_MIN = 60;

/**
 * The front of a book, which is never cut off: its width is fixed, and its
 * height follows from its shape. Shows the title and author instead while there
 * is none. Only for show, so what it is in must name the book.
 */
export const BookCover = (props: Props) => {
  const { cover } = props.book;
  return cover ? (
    <SavedCover key={cover.id} {...props} cover={cover} />
  ) : (
    <DrawnCover {...props} />
  );
};

function SavedCover({ cover, ...props }: Props & { cover: Cover }) {
  const { isMissing, source, onLoad, onError } = useSavedCover(cover);
  if (isMissing) return <DrawnCover {...props} />;
  return (
    // While it loads, a plain block keeps its place.
    <Front {...props} cover={cover} className="bg-muted">
      {source && (
        <Picture
          // Android reports failures late, so without this, one could be blamed
          // on the link that has replaced a saved copy.
          key={source.uri}
          source={source}
          cachePolicy="disk"
          contentFit="cover"
          transition={150}
          style={{ flex: 1 }}
          onLoad={onLoad}
          onError={onError}
        />
      )}
    </Front>
  );
}

/** Its text grows with its width. */
function DrawnCover({ book: { title, author }, width, isLarge }: Props) {
  const space = width * 0.06;
  // At the size of a picture, whatever size the phone's text is.
  const text = (size: number) => {
    const fontSize = Math.max(9, width * size);
    return {
      allowFontScaling: false,
      style: { fontSize, lineHeight: fontSize * 1.2 },
    };
  };
  return (
    <Front
      width={width}
      isLarge={isLarge}
      cover={null}
      className="bg-pill-ochre-tint"
    >
      <View style={{ flex: 1, padding: space }}>
        <View
          style={{ padding: space }}
          className="flex-1 justify-between overflow-hidden rounded-[2px] border border-primary"
        >
          {width < TEXT_WIDTH_MIN ? (
            <View className="flex-1 items-center justify-center">
              <BookOpenIcon size={18} color={colors.ochre} />
            </View>
          ) : (
            <>
              <Text
                {...text(0.125)}
                numberOfLines={5}
                android_hyphenationFrequency="normal"
                className="text-center font-semibold"
              >
                {coverTitle(title)}
              </Text>
              <Text
                {...text(0.095)}
                numberOfLines={2}
                className="text-center text-pill-ochre"
              >
                {author}
              </Text>
            </>
          )}
        </View>
      </View>
    </Front>
  );
}

const Front = ({
  width,
  isLarge = false,
  cover,
  className,
  children,
}: Omit<Props, 'book'> & {
  cover: Cover | null;
  className: string;
  children: React.ReactNode;
}) => {
  const shape = bookCoverShape(cover);
  return (
    <View
      aria-hidden
      testID="book-cover"
      style={{ width }}
      pointerEvents="none"
      className="shrink-0"
    >
      <View
        style={{ width: width * shape.width, aspectRatio: shape.ratio }}
        className={cn(
          'overflow-hidden',
          isLarge
            ? 'rounded-md shadow-[0_10px_28px_rgba(0,0,0,0.6)]'
            : 'rounded-[4px] shadow-[0_2px_6px_rgba(0,0,0,0.45)]',
          className,
        )}
      >
        {children}
      </View>
    </View>
  );
};
