import type { BookMatch } from '@personal-assistant/api-client';
import { describeMatch } from '@personal-assistant/shared';
import { OpenLibraryPicture } from '@/components/open-library-picture';

/** Books to choose from, from one side of a dialog to the other. */
export const BookMatchList = ({
  matches,
  startsWithAuthor = false,
  disabled,
  onChoose,
}: {
  matches: BookMatch[];
  /** For a book whose title is known, but not who wrote it. */
  startsWithAuthor?: boolean;
  disabled: boolean;
  onChoose: (match: BookMatch) => void;
}) => (
  <ul className="-mx-4 border-t">
    {matches.map((match) => {
      const [first, second] = startsWithAuthor
        ? [match.author, match.title]
        : [match.title, match.author];
      return (
        <li key={match.key} className="border-b">
          <button
            type="button"
            className="flex w-full items-center gap-3.5 px-4 py-2.5 text-left text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            // Disabling it would lose keyboard focus.
            aria-disabled={disabled}
            onClick={() => !disabled && onChoose(match)}
          >
            <OpenLibraryPicture
              coverId={match.openLibraryCoverId}
              className="w-10 max-sm:w-11"
            />
            <span className="min-w-0 leading-5 wrap-anywhere">
              <span className="block text-[15px] font-medium max-sm:text-base">
                {first}
              </span>
              <span className="block text-muted-foreground">{second}</span>
              <span className="block text-muted-foreground">
                {describeMatch(match)}
              </span>
            </span>
          </button>
        </li>
      );
    })}
  </ul>
);
