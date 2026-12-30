import type { Calendar, CalendarEvent } from '@personal-assistant/api-client';
import { addDays, format } from 'date-fns';
import { fromDate, toDate } from './dates';
import { labelDay } from './home';

const DAY = 24 * 60 * 60_000;

/**
 * How long the calendar is reused, so that opening the homepage is quick. If
 * Google could not be reached, it is asked again the next time.
 */
export const calendarStaleTime = (calendar: Calendar | undefined) =>
  calendar?.status === 'unavailable' ? 0 : 5 * 60_000;

/** What to say when the API works but could not read the calendar. */
export const calendarError = {
  title: 'Could not load your calendar',
  message: 'It could not be read from Google.',
};

/** What the colour of an event's dot means, for those who cannot see it. */
export const calendarOwner = (isOwn: boolean) => (isOwn ? 'Yours' : 'Shared');

/** An event as it is listed on one day. */
export type EventRow = {
  id: string;
  /** "09:30", "All day", or "Until 11:00" if it began on an earlier day. */
  time: string;
  title: string;
  location: string | null;
  /** "until Friday", if it is still on after this day. */
  until: string | null;
  isOwn: boolean;
};

type Span = {
  event: CalendarEvent;
  isAllDay: boolean;
  start: Date;
  /** The moment that it is over. */
  end: Date;
  firstDay: string;
  lastDay: string;
};

/** When each event is, where the device is. The earliest are first. */
const toSpans = (events: CalendarEvent[]): Span[] =>
  events
    .flatMap((event) => {
      const { startsAt, endsAt, startsOn, endsOn } = event;
      if (startsOn && endsOn) {
        return {
          event,
          isAllDay: true,
          start: toDate(startsOn),
          end: addDays(toDate(endsOn), 1),
          firstDay: startsOn,
          lastDay: endsOn,
        };
      }
      if (!startsAt || !endsAt) return [];
      const start = new Date(startsAt);
      const end = new Date(endsAt);
      // One that ends at midnight is not on the next day.
      const last = new Date(Math.max(start.getTime(), end.getTime() - 1));
      return {
        event,
        isAllDay: false,
        start,
        end,
        firstDay: fromDate(start),
        lastDay: fromDate(last),
      };
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());

/**
 * Says when an event ends if it goes on after a day. One that ends within a day
 * of starting, such as a late evening, does not need it.
 */
function describeEnd({ isAllDay, start, end, lastDay }: Span, today: string) {
  if (!isAllDay && end.getTime() - start.getTime() <= DAY) return null;
  const label = labelDay(lastDay, today);
  return `until ${label === 'Tomorrow' ? 'tomorrow' : label}`;
}

/** What is on today and not yet over. What lasts all day is first. */
export function listEventsToday(
  events: CalendarEvent[],
  now = new Date(),
): EventRow[] {
  const today = fromDate(now);
  const spans = toSpans(events).filter(
    ({ firstDay, end }) => firstDay <= today && end > now,
  );
  const startsToday = ({ isAllDay, firstDay }: Span) =>
    !isAllDay && firstDay === today;
  const sayWhen = (span: Span) => {
    const { isAllDay, start, end } = span;
    if (startsToday(span)) return format(start, 'HH:mm');
    const endsToday = !isAllDay && fromDate(end) === today;
    return endsToday ? `Until ${format(end, 'HH:mm')}` : 'All day';
  };
  return [
    ...spans.filter((span) => !startsToday(span)),
    ...spans.filter(startsToday),
  ].map((span) => ({
    id: span.event.id,
    time: sayWhen(span),
    title: span.event.title,
    location: span.event.location,
    until: span.lastDay > today ? describeEnd(span, today) : null,
    isOwn: span.event.isOwn,
  }));
}

/**
 * The events that start after today, with the day that each starts, and text
 * such as "19:00 Dinner" or "Camping, until Sunday". One that lasts several days
 * is only there once. What lasts all day comes first in each day.
 */
export function listEventsComingUp(events: CalendarEvent[], today: string) {
  const spans = toSpans(events).filter(({ firstDay }) => firstDay > today);
  return [
    ...spans.filter(({ isAllDay }) => isAllDay),
    ...spans.filter(({ isAllDay }) => !isAllDay),
  ].map((span) => {
    const { event, isAllDay, start, firstDay, lastDay } = span;
    const until = lastDay > firstDay ? describeEnd(span, today) : null;
    return {
      id: event.id,
      date: firstDay,
      isOwn: event.isOwn,
      text: [
        isAllDay ? event.title : `${format(start, 'HH:mm')} ${event.title}`,
        ...(until ? [until] : []),
      ].join(', '),
    };
  });
}
