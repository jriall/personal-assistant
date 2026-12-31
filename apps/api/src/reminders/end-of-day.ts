import { today } from '../validation/today.js';

const HOUR = 60 * 60 * 1000;

/**
 * The first moment of tomorrow in a time zone. Found by searching for when the
 * date changes, because a day can have 23 or 25 hours.
 */
export function endOfDay(timeZone: string, now: Date): Date {
  const date = today(timeZone, now);
  let before = now.getTime();
  let after = before + 26 * HOUR;
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (today(timeZone, new Date(middle)) === date) before = middle;
    else after = middle;
  }
  return new Date(after);
}
