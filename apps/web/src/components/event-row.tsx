import {
  calendarOwner,
  type EventRow as Event,
} from '@personal-assistant/shared';
import { CalendarIcon } from 'lucide-react';
import { HomeRow } from '@/components/home-row';
import { cn } from '@/lib/utils';

/** An event in the calendar. The colour of its icon says whose calendar it is in. */
export function EventRow({
  event: { time, title, location, until, isOwn },
}: {
  event: Omit<Event, 'location'> & Partial<Pick<Event, 'location'>>;
}) {
  const notes = [until, location].filter(Boolean).join(' · ');
  return (
    <HomeRow
      icon={
        <>
          <CalendarIcon
            aria-hidden
            className={cn(
              'size-5',
              isOwn ? 'text-calendar-own' : 'text-calendar-shared',
            )}
          />
          <span className="sr-only">{`${calendarOwner(isOwn)}: `}</span>
        </>
      }
    >
      <div className="flex justify-between gap-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4">
          <span>{title}</span>
          {notes && (
            <span className="text-sm text-muted-foreground">{notes}</span>
          )}
        </div>
        <span className="shrink-0 text-muted-foreground tabular-nums">
          {time}
        </span>
      </div>
    </HomeRow>
  );
}
