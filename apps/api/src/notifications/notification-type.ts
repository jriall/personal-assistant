import type { Prisma } from '../generated/prisma/client.js';

/** Something to notify the user about. */
export interface Due {
  /**
   * What it is about, starting with its type. There is only ever one
   * notification with the same key, so put in it whatever should make another.
   */
  key: string;
  /**
   * The facts that `describe` needs. They are copied, so later changes to the
   * item do not reach the notification.
   */
  data: Prisma.InputJsonObject;
}

/** How a notification is shown. */
export interface Wording {
  emoji: string;
  text: string;
}

/**
 * A kind of notification. To add one, write this and put it in `TYPES`. Neither
 * app needs to change.
 */
export interface NotificationType {
  /** Such as `birthday_today`. Saved, so do not rename it. */
  type: string;
  /**
   * Everything that is due. It is asked every hour, so it returns the same ones
   * again for as long as they are due.
   */
  find(
    db: Prisma.TransactionClient,
    userId: string,
    /** As YYYY-MM-DD. */
    today: string,
  ): Promise<Due[]>;
  /**
   * Worked out each time it is loaded, so that it stays true. Must be able to
   * read what every earlier version of `find` saved, and throws if it cannot.
   */
  describe(data: unknown, today: string): Wording;
}
