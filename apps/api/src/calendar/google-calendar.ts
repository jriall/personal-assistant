import { z } from 'zod';
import { TOKEN_URL } from '../tracing/google-traces.js';
import type { CalendarEvent } from './calendar.dto.js';

/** The narrowest permission that includes calendars shared with an account. */
const SCOPE = 'https://www.googleapis.com/auth/calendar.events.readonly';

/** Stops asking long before the API's own limit of 30 seconds. */
const TIMEOUT = 10_000;

/** Asks for nothing else, such as who else is invited or how to join. */
const FIELDS =
  'nextPageToken,items(id,status,summary,location,visibility,start(date,dateTime),end(date,dateTime),attendees(self,responseStatus))';

export const GOOGLE = {
  calendars: 'https://www.googleapis.com/calendar/v3/calendars',
  /**
   * Gives this container a token for its own service account, so there is no
   * key. Exists only on Google Cloud.
   */
  token: TOKEN_URL,
};

/**
 * Why the calendar could not be read. The message is safe to log: it never has
 * the calendar's ID, which is an email address, or anything from an event.
 */
export class GoogleCalendarError extends Error {}

const Time = z.union([
  z.object({ date: z.iso.date() }),
  z.object({ dateTime: z.iso.datetime({ offset: true }) }),
]);
const Event = z.object({
  id: z.string(),
  status: z.string().optional(),
  summary: z.string().optional(),
  location: z.string().optional(),
  visibility: z.string().optional(),
  start: Time,
  end: Time,
  attendees: z
    .array(
      z.object({
        self: z.boolean().optional(),
        responseStatus: z.string().optional(),
      }),
    )
    .optional(),
});
type Event = z.infer<typeof Event>;

const Token = z.object({ access_token: z.string() });
const Page = z.object({
  items: z.array(Event).default([]),
  nextPageToken: z.string().optional(),
});
const Failure = z.object({
  error: z.object({
    // Google's own code, such as notFound. Its messages are never used.
    errors: z.tuple([z.object({ reason: z.string().regex(/^\w+$/) })], z.any()),
  }),
});

/**
 * Every event that is on between two moments, the soonest first, with each time
 * that a recurring one happens. Leaves out what was cancelled or declined.
 */
export async function listGoogleEvents(
  calendarId: string,
  from: Date,
  to: Date,
  google = GOOGLE,
): Promise<CalendarEvent[]> {
  const signal = AbortSignal.timeout(TIMEOUT);
  const { access_token: token } = await ask(
    'The token service',
    `${google.token}?${new URLSearchParams({ scopes: SCOPE })}`,
    { headers: { 'Metadata-Flavor': 'Google' }, signal },
    Token,
  );
  const events: Event[] = [];
  let pageToken: string | undefined;
  do {
    const query = new URLSearchParams({
      singleEvents: 'true',
      orderBy: 'startTime',
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      // Only the calendar's own reply to an invitation, not other people.
      maxAttendees: '1',
      fields: FIELDS,
      ...(pageToken && { pageToken }),
    });
    const page = await ask(
      'Google Calendar',
      `${google.calendars}/${encodeURIComponent(calendarId)}/events?${query}`,
      { headers: { Authorization: `Bearer ${token}` }, signal },
      Page,
    );
    events.push(...page.items);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return events.filter(isGoingAhead).map(toCalendarEvent);
}

/** Errors never repeat the address or the reply, because both are private. */
async function ask<Reply>(
  name: string,
  url: string,
  options: RequestInit,
  schema: z.ZodType<Reply>,
): Promise<Reply> {
  let response: Response;
  try {
    response = await fetch(url, { ...options, cache: 'no-store' });
  } catch (error) {
    const kind = error instanceof Error ? error.name : 'unknown error';
    throw new GoogleCalendarError(`${name} could not be reached (${kind})`);
  }
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const { data } = Failure.safeParse(body);
    const reason = data ? ` ${data.error.errors[0].reason}` : '';
    throw new GoogleCalendarError(
      `${name} answered ${response.status}${reason}`,
    );
  }
  const { data } = schema.safeParse(body);
  if (!data) throw new GoogleCalendarError(`${name} sent an unexpected reply`);
  return data;
}

const isGoingAhead = ({ status, attendees = [] }: Event) =>
  status !== 'cancelled' &&
  !attendees.some(
    ({ self, responseStatus }) => self && responseStatus === 'declined',
  );

function toCalendarEvent(event: Event): CalendarEvent {
  const { id, summary, location, start, end } = event;
  return {
    id,
    title: summary?.trim() || (isPrivate(event) ? 'Busy' : 'No title'),
    // One line, because addresses can have several.
    location: location?.trim().replace(/\s*\n\s*/g, ', ') || null,
    startsAt: 'dateTime' in start ? new Date(start.dateTime) : null,
    endsAt: 'dateTime' in end ? new Date(end.dateTime) : null,
    startsOn: 'date' in start ? start.date : null,
    endsOn: 'date' in end ? dayBefore(end.date) : null,
  };
}

/** Google leaves out the title of these unless an account may edit them. */
const isPrivate = ({ visibility }: Event) =>
  visibility === 'private' || visibility === 'confidential';

/** Google gives the day after the last. */
function dayBefore(date: string) {
  const day = new Date(date);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}
