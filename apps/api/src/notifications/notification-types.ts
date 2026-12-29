import { birthdaySoon, birthdayToday } from './birthday-notifications.js';
import type { NotificationType } from './notification-type.js';

/**
 * Every kind of notification. They are checked in this order, and the newest is
 * shown first, so a birthday that is today sits above those that are coming up.
 */
export const TYPES: NotificationType[] = [birthdaySoon, birthdayToday];
