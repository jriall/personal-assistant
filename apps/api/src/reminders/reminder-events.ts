import type { BaseEvent } from '../events/event.js';

/** Google accepted a reminder for at least one phone. It may not be shown. */
export interface ReminderSentEvent extends BaseEvent {
  name: 'reminder.sent';
  data: {
    kind: 'habits';
    /** How many habits were left. */
    count: number;
  };
}

export const reminderSentEvent = (
  data: ReminderSentEvent['data'],
): ReminderSentEvent => ({ name: 'reminder.sent', data });
