import type { Area } from '@personal-assistant/api-client';
import {
  acceptAreaLabel,
  SUGGESTED,
  suggestedAreaLabel,
} from '@personal-assistant/shared';
import { SparklesIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Offers an area, at the end of the line with the label of the field. Only on
 * top of space that is already there, so that nothing moves when it appears.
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
        className="absolute -top-1.5 right-0 max-w-[calc(100%-2.75rem)] animate-in duration-150 fade-in pointer-coarse:-top-6 pointer-coarse:h-11 pointer-coarse:rounded-[1rem] pointer-coarse:border-t-16 pointer-coarse:border-b-4"
        onClick={() => onAccept(area)}
      >
        {/* There is only room for the name on a phone. */}
        <SparklesIcon className="sm:hidden" />
        <span className="truncate">
          <span className="max-sm:hidden">{SUGGESTED} </span>
          {area.name}
        </span>
      </Button>
    )}
  </>
);
