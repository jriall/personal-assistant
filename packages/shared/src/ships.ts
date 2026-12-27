import { getDay, type Day } from 'date-fns';
import { toDate } from './dates';

/** The ship for each day of the week, starting from Sunday. */
const week = [
  'hms-beagle',
  'hms-surprise',
  'hms-victory',
  'endeavour',
  'cutty-sark',
  'endurance',
  'golden-hind',
] as const;

/** Also the name of its files in both apps. */
export type ShipName = (typeof week)[number];

/** The ship to show on a date, such as 2026-07-03. */
export const shipOfTheDay = (date: string): ShipName =>
  // Always 0 to 6, though its type is any number.
  week[getDay(toDate(date)) as Day];
