import { BookOpenIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A cover to choose from, which the API passes on without saving it. */
export const OpenLibraryPicture = ({
  coverId,
  className,
}: {
  /** Open Library's number for it. An icon is shown if there is none. */
  coverId: number | null;
  className?: string;
}) => (
  <span
    className={cn(
      'grid aspect-2/3 shrink-0 place-items-center overflow-hidden rounded-[4px] bg-muted text-muted-foreground',
      className,
    )}
  >
    {coverId === null ? (
      <BookOpenIcon className="size-4.5" />
    ) : (
      <img
        src={`/api/book-covers/previews/${coverId}`}
        alt=""
        draggable={false}
        className="size-full object-cover"
      />
    )}
  </span>
);
