import type { Area } from '@personal-assistant/api-client';
import {
  acceptAreaLabel,
  suggestedAreaLabel,
} from '@personal-assistant/shared';
import { Button } from '@/components/ui/button';

/**
 * Offers an area, at the end of the line with the label of the field, which
 * is the whole row on a phone. Only on top of space that is already there, so that nothing moves when it appears.
 */
export const SuggestedArea = ({
  area,
  onAccept,
}: {
  area: Area | undefined;
  onAccept: (area: Area) => void;
}) => (
  <>
    {/* Always there, because screen readers only notice changes to it. */}
    <span role="status" className="sr-only">
      {area && suggestedAreaLabel(area)}
    </span>
    {area && (
      <Button
        variant="secondary"
        size="xs"
        aria-label={acceptAreaLabel(area)}
        title={area.name}
        // On a touch screen it can be tapped above and below what is seen.
        className="absolute right-0 animate-in duration-150 fade-in max-sm:top-0 max-sm:h-9 max-sm:max-w-[65%] max-sm:px-3 max-sm:text-sm sm:-top-1.5 sm:max-w-[calc(100%-2.75rem)] sm:pointer-coarse:-top-6 sm:pointer-coarse:h-11 sm:pointer-coarse:rounded-[1rem] sm:pointer-coarse:border-t-16 sm:pointer-coarse:border-b-4"
        onClick={() => onAccept(area)}
      >
        <span className="truncate">{suggestedAreaLabel(area)}</span>
      </Button>
    )}
  </>
);
