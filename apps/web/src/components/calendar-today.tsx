import { calendarError, listEventsToday } from '@personal-assistant/shared';
import { useSyncExternalStore } from 'react';
import { EventRow } from '@/components/event-row';
import { HomeSection } from '@/components/home-section';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useCalendar } from '@/hooks/use-calendar';
import { cn } from '@/lib/utils';

const MINUTE = 60_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 10_000);
  return () => clearInterval(timer);
}

const currentMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/**
 * The events that are on today and not yet over. Shows nothing if there are
 * none, or no calendar.
 */
export function CalendarToday({ className }: { className?: string }) {
  const calendar = useCalendar();
  const now = useSyncExternalStore(subscribe, currentMinute, currentMinute);
  // Says nothing if the API failed, because the tasks do, and there may be no
  // calendar.
  if (!calendar.data) return null;
  if (calendar.data.status === 'unavailable') {
    return (
      <div className={className}>
        <HomeSection title="Calendar">
          <div className="flex flex-col items-start gap-3">
            <Alert variant="destructive">
              <AlertTitle>{calendarError.title}</AlertTitle>
              <AlertDescription>{calendarError.message}</AlertDescription>
            </Alert>
            <Button
              variant="secondary"
              disabled={calendar.isFetching}
              onClick={() => void calendar.refetch()}
            >
              Try again
            </Button>
          </div>
        </HomeSection>
      </div>
    );
  }
  const events = listEventsToday(calendar.data.events, new Date(now));
  if (events.length === 0) return null;
  return (
    <div className={cn('animate-in fade-in-0', className)}>
      <HomeSection title="Calendar">
        <ul className="border-t">
          {events.map((event) => (
            <li key={event.id} className="border-b wide:py-1.5">
              <EventRow event={event} />
            </li>
          ))}
        </ul>
      </HomeSection>
    </div>
  );
}
