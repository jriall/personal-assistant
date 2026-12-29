import type { BaseEvent } from '../events/event.js';
import type { Notification } from '../generated/prisma/client.js';

/**
 * What events say about a notification. Its key and facts are left out, because
 * they can hold what the user wrote, such as a name.
 */
interface NotificationState {
  type: string;
  createdAt: Date;
  dismissedAt: Date | null;
}

export interface NotificationCreatedEvent extends BaseEvent {
  name: 'notification.created';
  data: { state: NotificationState };
}

export interface NotificationDismissedEvent extends BaseEvent {
  name: 'notification.dismissed';
  data: {
    changes: { dismissedAt: { from: null; to: Date | null } };
    state: NotificationState;
  };
}

const toState = (notification: Notification): NotificationState => ({
  type: notification.type,
  createdAt: notification.createdAt,
  dismissedAt: notification.dismissedAt,
});

const about = (notification: Notification) => ({
  item: { type: 'notification' as const, id: notification.id },
});

export const notificationCreatedEvent = (
  notification: Notification,
): NotificationCreatedEvent => ({
  name: 'notification.created',
  ...about(notification),
  data: { state: toState(notification) },
});

export const notificationDismissedEvent = (
  notification: Notification,
): NotificationDismissedEvent => ({
  name: 'notification.dismissed',
  ...about(notification),
  data: {
    changes: { dismissedAt: { from: null, to: notification.dismissedAt } },
    state: toState(notification),
  },
});
