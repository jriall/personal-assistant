import { differenceInCalendarDays } from 'date-fns';
import { formatDate, formatNear, formatShort, toDate, today } from './dates';

/** A due date, worded in the same way by every client. */
export type Due = {
  date: string;
  /** Short enough for a list: "Today", "2 days overdue" or "7 Jan". */
  label: string;
  /** The whole date, for screen readers. */
  spokenLabel: string;
  /** Null when the date needs no attention. */
  urgency: 'overdue' | 'today' | null;
};

/** Nearer than this, a day and month cannot be mistaken for another year's. */
const NEAR_DAYS = 300;

/**
 * Only what is open can be overdue, and not until the day after it is due.
 * Anything finished or archived has just its date.
 */
export function describeDue(
  date: string,
  { isOpen, currentDate = today() }: { isOpen: boolean; currentDate?: string },
): Due {
  const full = formatDate(date);
  const days = differenceInCalendarDays(toDate(date), toDate(currentDate));
  if (isOpen && days < 0) {
    return {
      date,
      label: days === -1 ? '1 day overdue' : `${-days} days overdue`,
      spokenLabel: `${full}, overdue`,
      urgency: 'overdue',
    };
  }
  if (isOpen && days === 0) {
    return {
      date,
      label: 'Today',
      spokenLabel: `${full}, today`,
      urgency: 'today',
    };
  }
  const isNear = days > 0 && days < NEAR_DAYS;
  return {
    date,
    label:
      isOpen && days === 1
        ? 'Tomorrow'
        : isNear
          ? formatShort(date)
          : formatNear(date, currentDate),
    spokenLabel: full,
    urgency: null,
  };
}
