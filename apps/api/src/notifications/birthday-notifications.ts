import { z } from 'zod';
import { findNext } from '../birthdays/next-birthday.js';
import { addMonths, daysBetween } from '../recurring-tasks/schedule.js';
import { defineNotification } from './notification-type.js';

/** What is saved about a birthday. */
const Facts = z.object({
  birthdayId: z.string(),
  name: z.string(),
  /** The birthday itself, as YYYY-MM-DD. */
  date: z.iso.date(),
  /** The age on that date. Null when the year is not known. */
  age: z.number().nullable(),
});
type Facts = z.infer<typeof Facts>;

/** From some months before a birthday until the day before, or only on the day. */
export const isDue = (date: string, monthsAhead: number, today: string) =>
  monthsAhead === 0
    ? date === today
    : today < date && today >= addMonths(date, -monthsAhead);

/** Such as 3 May, with the year if it is not this one. */
const formatDay = (date: string, withYear: boolean) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: withYear ? 'numeric' : undefined,
  }).format(new Date(date));

export function describeBirthday(
  { name, date, age }: Pick<Facts, 'name' | 'date' | 'age'>,
  today: string,
): string {
  const days = daysBetween(today, date);
  if (days === 0) {
    return age === null
      ? `It’s ${name}’s birthday today`
      : `${name} turns ${age} today`;
  }
  if (days < 0) {
    const day = formatDay(date, date.slice(0, 4) !== today.slice(0, 4));
    return age === null
      ? `${name}’s birthday was on ${day}`
      : `${name} turned ${age} on ${day}`;
  }
  const when = `${days === 1 ? 'tomorrow' : `in ${days} days`}, on ${formatDay(date, false)}`;
  return age === null
    ? `${name}’s birthday is ${when}`
    : `${name} is turning ${age} ${when}`;
}

const birthdayType = (
  type: string,
  emoji: string,
  monthsAhead: number,
  toTaskTitle?: (name: string) => string,
) =>
  defineNotification({
    type,
    facts: Facts,
    async find(db, userId, today) {
      const birthdays = await db.birthday.findMany({
        where: { userId, archivedAt: null },
        orderBy: { id: 'asc' },
      });
      return birthdays.flatMap((birthday) => {
        const { nextDate: date, nextAge: age } = findNext(birthday, today);
        // Nobody turns 0 on the day they are born.
        if (age === 0 || !isDue(date, monthsAhead, today)) return [];
        const { id, name } = birthday;
        const data = { birthdayId: id, name, date, age };
        return [{ key: `${type}:${id}:${date}`, data }];
      });
    },
    describe: (facts, today) => ({
      emoji,
      text: describeBirthday(facts, today),
      item: { type: 'birthday', id: facts.birthdayId },
      taskTitle: toTaskTitle?.(facts.name),
    }),
  });

/** In time to buy a gift. */
export const birthdaySoon = birthdayType(
  'birthday_soon',
  '🎁',
  1,
  (name) => `Buy a gift for ${name}`,
);
export const birthdayToday = birthdayType('birthday_today', '🎂', 0);
