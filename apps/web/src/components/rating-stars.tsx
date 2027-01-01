import {
  describeRating,
  ratingOptions,
  toggleRating,
} from '@personal-assistant/shared';
import { StarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const choices = [...ratingOptions].reverse();

/** Five stars for rating something. Choosing its rating again removes it. */
export const RatingStars = ({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (rating: number | null) => void;
}) => (
  <div className="flex items-center gap-2.5 max-wide:flex-col max-wide:gap-0">
    <div role="group" aria-label="Rating" className="flex">
      {choices.map(({ value: rating, spokenLabel }) => (
        <button
          key={rating}
          type="button"
          aria-label={spokenLabel}
          aria-pressed={rating === value}
          className="rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:p-1.75"
          onClick={() => onChange(toggleRating(value, rating))}
        >
          <StarIcon
            strokeWidth={1.75}
            className={cn(
              'size-6.5 transition-colors pointer-coarse:size-7.5',
              rating <= (value ?? 0)
                ? 'fill-current text-primary'
                : 'text-star-outline',
            )}
          />
        </button>
      ))}
    </div>
    <span aria-hidden className="text-sm text-muted-foreground">
      {describeRating(value)}
    </span>
  </div>
);
