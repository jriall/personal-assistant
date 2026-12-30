import { listGoogleEvents } from './calendar/google-calendar.js';

// Tests whether the API's service account can read the calendar in CALENDAR_ID,
// and says nothing about what is in it. Only works on Google Cloud: see
// docs/calendar.md.
const calendarId = process.env.CALENDAR_ID;
try {
  if (!calendarId) throw new Error('CALENDAR_ID is not set');
  const from = new Date();
  const to = new Date(from);
  to.setUTCDate(to.getUTCDate() + 7);
  const events = await listGoogleEvents(calendarId, from, to);
  const hidden = events.filter(({ title }) => title === 'Busy').length;
  console.log(
    `The calendar can be read. Events in the next 7 days: ${events.length}, of which private: ${hidden}`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
}
