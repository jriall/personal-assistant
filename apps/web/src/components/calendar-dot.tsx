import { calendarOwner } from '@personal-assistant/shared';
import { cn } from '@/lib/utils';

/** Whose calendar an event is in. As high as a line, to be level with the text. */
export const CalendarDot = ({ isOwn }: { isOwn: boolean }) => (
  <span className="flex h-6 shrink-0 items-center">
    <span
      aria-hidden
      className={cn(
        'size-2.5 rounded-full',
        isOwn ? 'bg-calendar-own' : 'bg-calendar-shared',
      )}
    />
    <span className="sr-only">{`${calendarOwner(isOwn)}: `}</span>
  </span>
);
