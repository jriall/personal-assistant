import {
  listGoogleEvents,
  toCalendarIds,
} from '../calendar/google-calendar.js';

// Tests whether the API's service account can read each of the calendars in
// CALENDAR_IDS, and says nothing about what is in them. Only works on Google
// Cloud: see docs/calendar.md.
const calendarIds = toCalendarIds(process.env.CALENDAR_IDS);
if (calendarIds.length === 0) {
  console.error('CALENDAR_IDS is not set');
  process.exitCode = 1;
}
const from = new Date();
const to = new Date(from);
to.setUTCDate(to.getUTCDate() + 7);
for (const [index, id] of calendarIds.entries()) {
  const name = `Calendar ${index + 1} of ${calendarIds.length}`;
  try {
    const events = await listGoogleEvents([id], from, to);
    const hidden = events.filter(({ title }) => title === 'Busy').length;
    console.log(
      `${name} can be read. Events in the next 7 days: ${events.length}, of which private: ${hidden}`,
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown error';
    // Each is read by itself, so it would always be called the first.
    console.error(`${name}: ${reason.replace(/^Calendar 1/, 'Google')}`);
    process.exitCode = 1;
  }
}
