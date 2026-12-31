import { Collapse } from '@/components/collapse';
import { Skeleton } from '@/components/ui/skeleton';
import { useMorningBriefing } from '@/hooks/use-morning-briefing';

/**
 * What Claude wrote about the day, as plain text. Says nothing when there is none
 * or it failed, because the rest of the page still works.
 */
export function MorningBriefing() {
  const { data: text, isLoading } = useMorningBriefing();
  return (
    <Collapse isOpen={isLoading || !!text}>
      {text ? (
        <p className="max-w-prose animate-in pt-2 text-muted-foreground fade-in-0">
          {text}
        </p>
      ) : (
        // As high as a usual text: two lines, or four on a phone.
        <div
          role="status"
          aria-label="Loading your morning briefing"
          className="flex max-w-prose flex-col gap-2 pt-3 pb-1"
        >
          <Skeleton className="h-4" />
          <Skeleton className="h-4 sm:hidden" />
          <Skeleton className="h-4 sm:hidden" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      )}
    </Collapse>
  );
}
