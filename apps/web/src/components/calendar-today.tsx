import { calendarError, listEventsToday } from '@personal-assistant/shared';
import { useSyncExternalStore } from 'react';
import { CalendarDot } from '@/components/calendar-dot';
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
          {events.map(({ id, time, title, location, until, isOwn }) => (
            <li key={id} className="flex gap-3 border-b py-2.5">
              <CalendarDot isOwn={isOwn} />
              <span className="w-14 shrink-0 text-muted-foreground tabular-nums">
                {time}
              </span>
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4">
                <span className="wrap-anywhere">{title}</span>
                {(until ?? location) && (
                  <span className="text-sm wrap-anywhere text-muted-foreground">
                    {[until, location].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </HomeSection>
    </div>
  );
}
