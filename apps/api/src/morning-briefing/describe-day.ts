import type { Birthday } from '../birthdays/birthday.dto.js';
import type { CalendarEvent } from '../calendar/calendar.dto.js';
import { daysBetween } from '../recurring-tasks/schedule.js';
import type { Task } from '../tasks/task.dto.js';
import { today } from '../validation/today.js';

// This text is sent to Anthropic, so ask the owner before adding anything to it.
// It has no network or clock, so that every kind of day can be tested.

/** How many days after today are included. */
const DAYS_AHEAD = 3;

export interface Day {
  now: Date;
  timeZone: string;
  events: Pick<
    CalendarEvent,
    'title' | 'isOwn' | 'startsAt' | 'endsAt' | 'startsOn' | 'endsOn'
  >[];
  birthdays: Pick<Birthday, 'name' | 'nextDate'>[];
  /** Only open ones. */
  tasks: Pick<Task, 'title' | 'dueDate'>[];
}

export interface DescribedDay {
  text: string;
  eventCount: number;
  birthdayCount: number;
  taskCount: number;
}

type Times = { startsAt: Date; endsAt: Date };
type Dates = { startsOn: string; endsOn: string };

/**
 * What Claude is told about today and the next few days. Works out everything
 * that has to be right, because the model makes mistakes with free time.
 */
export function describeDay(day: Day): DescribedDay {
  const { now, timeZone } = day;
  const date = today(timeZone, now);
  const isNear = (other: string) => daysBetween(date, other) <= DAYS_AHEAD;

  const events = day.events.flatMap(({ title, isOwn, ...when }) => {
    const { startsAt, endsAt, startsOn, endsOn } = when;
    const owner = isOwn ? 'own' : 'shared';
    if (startsAt && endsAt) {
      if (endsAt <= now || !isNear(today(timeZone, startsAt))) return [];
      const times = describeTimes({ startsAt, endsAt }, now, timeZone);
      return [`${times}, ${owner}: ${JSON.stringify(title)}`];
    }
    if (startsOn && endsOn) {
      if (endsOn < date || !isNear(startsOn)) return [];
      const dates = describeDates({ startsOn, endsOn }, date);
      return [`${dates}, ${owner}: ${JSON.stringify(title)}`];
    }
    return [];
  });
  const birthdays = day.birthdays
    .filter(({ nextDate }) => isNear(nextDate))
    .map(({ name, nextDate }) => {
      return `${nameDay(nextDate, date)}: ${JSON.stringify(name)}`;
    });
  const tasks = day.tasks.flatMap(({ title, dueDate }) => {
    if (!dueDate || !isNear(dueDate)) return [];
    const due = `due ${nameDay(dueDate, date)}`;
    return [
      `${dueDate < date ? `late, was ${due}` : due}: ${JSON.stringify(title)}`,
    ];
  });

  const text = `Now: ${nameWeekday(date)} ${formatTime(now, timeZone)}
Free today: ${findFreeTime(day)}

Events:
${toList(events)}

Birthdays:
${toList(birthdays)}

Tasks:
${toList(tasks)}`;
  return {
    text,
    eventCount: events.length,
    birthdayCount: birthdays.length,
    taskCount: tasks.length,
  };
}

const toList = (lines: string[]) =>
  lines.map((line) => `- ${line}`).join('\n') || 'none';

/**
 * When the user has nothing of their own on for the rest of today. An event that
 * lasts all day leaves it free, because it is usually where they are or a
 * reminder.
 */
function findFreeTime({ now, timeZone, events }: Day): string {
  const date = today(timeZone, now);
  const busy = events
    .flatMap(({ isOwn, startsAt, endsAt }) =>
      isOwn && startsAt && endsAt && endsAt > startsAt && endsAt > now
        ? [{ startsAt, endsAt }]
        : [],
    )
    .filter(({ startsAt }) => today(timeZone, startsAt) <= date)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const free: string[] = [];
  let freeFrom = now;
  for (const { startsAt, endsAt } of busy) {
    if (startsAt > freeFrom) {
      const until = formatTime(startsAt, timeZone);
      free.push(
        freeFrom === now
          ? `before ${until}`
          : `${formatTime(freeFrom, timeZone)}-${until}`,
      );
    }
    if (endsAt > freeFrom) freeFrom = endsAt;
  }
  if (freeFrom === now) return 'all day';
  // Otherwise the last event goes on until midnight or later.
  if (today(timeZone, freeFrom) === date) {
    free.push(`after ${formatTime(freeFrom, timeZone)}`);
  }
  return free.join(', ') || 'none';
}

/** Such as "Today, 09:00-10:00" or "Today, 22:00 until Tomorrow 02:00". */
function describeTimes(
  { startsAt, endsAt }: Times,
  now: Date,
  timeZone: string,
): string {
  const date = today(timeZone, now);
  const startDate = today(timeZone, startsAt);
  const end = formatTime(endsAt, timeZone);
  // One that ends at midnight does not go on into the next day.
  const lastMoment = new Date(
    Math.max(startsAt.getTime(), endsAt.getTime() - 1),
  );
  const endDate = today(timeZone, lastMoment);
  const until =
    endDate === latest(startDate, date)
      ? end
      : `${nameDay(today(timeZone, endsAt), date)} ${end}`;
  if (startDate < date) return `Today, until ${until}`;
  const start = `${nameDay(startDate, date)}, ${formatTime(startsAt, timeZone)}`;
  return `${start}${endDate === startDate ? '-' : ' until '}${until}`;
}

/** Such as "Today, All day" or "Tomorrow, All day, until Sunday". */
function describeDates({ startsOn, endsOn }: Dates, date: string): string {
  const first = latest(startsOn, date);
  const until = endsOn > first ? `, until ${nameDay(endsOn, date)}` : '';
  return `${nameDay(first, date)}, All day${until}`;
}

const latest = (a: string, b: string) => (a > b ? a : b);

const nameWeekday = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'long',
  }).format(new Date(date));

/** Adds the date when a weekday could mean another week. */
function nameDay(date: string, todayDate: string): string {
  const days = daysBetween(todayDate, date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (Math.abs(days) < 7) return nameWeekday(date);
  const dayAndMonth = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
  }).format(new Date(date));
  return `${nameWeekday(date)} ${dayAndMonth}`;
}

const formatTime = (time: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(time);
