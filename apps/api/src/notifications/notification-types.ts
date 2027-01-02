import { birthdaySoon, birthdayToday } from './birthday-notifications.js';
import type { NotificationType } from './notification-type.js';
import { plantaRejected, plantsDue } from './planta-notifications.js';

/**
 * Every kind of notification. They are checked in this order, and the newest is
 * shown first, so a birthday that is today sits above those that are coming up,
 * and both sit above the plants.
 */
export const TYPES: NotificationType[] = [
  plantaRejected,
  plantsDue,
  birthdaySoon,
  birthdayToday,
];
