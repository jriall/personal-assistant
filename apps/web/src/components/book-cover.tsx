import type { Book } from '@personal-assistant/api-client';
import { bookCoverShape, coverTitle } from '@personal-assistant/shared';
import { BookOpenIcon } from 'lucide-react';
import { useState } from 'react';
import { useSmallCoverLink } from '@/hooks/use-covers';
import { cn } from '@/lib/utils';

/**
 * The front of a book, which is never cut off: its width is fixed, and its
 * height follows from its shape. Shows the title and author instead while there
 * is none. Only for show, so name the book beside it or in a link around it.
 */
export function BookCover({
  book: { title, author, cover },
  className,
  isLarge = false,
}: {
  book: Pick<Book, 'title' | 'author' | 'cover'>;
  /** Its width, such as `w-12`. */
  className: string;
  /** For its own page, where it is above the rest. */
  isLarge?: boolean;
}) {
  const { query, refresh } = useSmallCoverLink(cover);
  const [loadedUrl, setLoadedUrl] = useState<string>();
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = query.data;
  const isMissing =
    !cover || query.isError || url === null || (url && url === failedUrl);
  const { ratio, width } = bookCoverShape(isMissing ? null : cover);

  return (
    <span aria-hidden className={cn('@container block shrink-0', className)}>
      <span
        className={cn(
          'block overflow-hidden',
          isLarge ? 'rounded-md wide:rounded-lg' : 'rounded-[4px]',
          // While it loads, a plain block keeps its place.
          url && url === loadedUrl ? 'bg-transparent' : 'bg-muted',
          (isMissing || url === loadedUrl) &&
            (isLarge
              ? 'shadow-[0_10px_28px_rgb(0_0_0/0.6)] wide:shadow-[0_16px_40px_rgb(0_0_0/0.6)]'
              : 'shadow-[0_2px_6px_rgb(0_0_0/0.45)]'),
        )}
        style={{ aspectRatio: ratio, width: `${width * 100}%` }}
      >
        {isMissing ? (
          <DrawnCover title={title} author={author} />
        ) : (
          url && (
            <img
              src={url}
              alt=""
              draggable={false}
              className={cn(
                'size-full transition-opacity duration-150',
                url !== loadedUrl && 'opacity-0',
              )}
              onLoad={() => setLoadedUrl(url)}
              onError={() => {
                setFailedUrl(url);
                refresh();
              }}
            />
          )
        )}
      </span>
    </span>
  );
}

/** Its text grows with its width. Below 60 pixels there is only room for an icon. */
const DrawnCover = ({ title, author }: Pick<Book, 'title' | 'author'>) => (
  <span className="flex size-full bg-pill-ochre-tint p-[6cqw] text-center leading-[1.2] text-foreground">
    <span className="flex min-w-0 flex-1 flex-col justify-between overflow-hidden rounded-[2px] border border-primary p-[6cqw]">
      <BookOpenIcon className="m-auto size-4.5 shrink-0 text-pill-ochre @min-[60px]:hidden" />
      <span className="line-clamp-5 text-[max(9px,12.5cqw)] font-semibold hyphens-auto wrap-break-word @max-[60px]:hidden">
        {coverTitle(title)}
      </span>
      <span className="line-clamp-2 text-[max(9px,9.5cqw)] text-pill-ochre @max-[60px]:hidden">
        {author}
      </span>
    </span>
  </span>
);
