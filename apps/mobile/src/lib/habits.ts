import { weekOf } from '@personal-assistant/shared';

/** The dates of a week, and what to ask the API for them. */
export function weekRange(today: string, weeksAgo = 0) {
  const dates = weekOf(today, -weeksAgo);
  const [from = today] = dates;
  return { dates, range: { from, to: dates.at(-1) ?? today } };
}
