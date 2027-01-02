import type { z } from 'zod';
import type { Prisma } from '../generated/prisma/client.js';

/** Something to notify the user about. */
export interface Due<
  Facts extends Prisma.InputJsonObject = Prisma.InputJsonObject,
> {
  /**
   * What it is about, starting with its type. There is only ever one
   * notification with the same key, so put in it whatever should make another.
   */
  key: string;
  /**
   * The facts that `describe` needs. They are copied, so later changes to the
   * item do not reach the notification.
   */
  data: Facts;
}

/** How a notification is shown. */
export interface Wording {
  emoji: string;
  text: string;
  /** What a task that can be added from it is called. */
  taskTitle?: string;
  /** Somewhere outside the app to go. Only ever an address written in the code. */
  link?: { label: string; url: `https://${string}` };
}

/** What a kind of notification is made from. `Facts` is what it saves. */
interface Definition<Facts extends Prisma.InputJsonObject> {
  /** Such as `birthday_today`. Saved, so do not rename it. */
  type: string;
  /**
   * Checks what is read back, which an earlier version may have saved. It must
   * still accept that, so make anything added later optional.
   */
  facts: z.ZodType<Facts>;
  /**
   * Everything that is due. It is asked every hour, so it returns the same ones
   * again for as long as they are due.
   */
  find(
    db: Prisma.TransactionClient,
    userId: string,
    /** As YYYY-MM-DD. */
    today: string,
  ): Promise<Due<Facts>[]>;
  /**
   * Whether to still show it. Leave out for one that stays until it is
   * dismissed, which most should.
   */
  isCurrent?(facts: Facts, today: string): boolean;
  /** Worked out each time it is loaded, so that it stays true. */
  describe(facts: Facts, today: string): Wording;
}

/** A kind of notification, without the type of what it saves. */
export interface NotificationType {
  type: string;
  find(
    db: Prisma.TransactionClient,
    userId: string,
    today: string,
  ): Promise<Due[]>;
  /** Throws if it cannot read what was saved, as `describe` does. */
  isCurrent(data: unknown, today: string): boolean;
  describe(data: unknown, today: string): Wording;
}

/**
 * Defines a kind of notification. To add one, use this and put the result in
 * `TYPES`. Neither app needs to change.
 */
export const defineNotification = <Facts extends Prisma.InputJsonObject>({
  type,
  facts,
  find,
  isCurrent,
  describe,
}: Definition<Facts>): NotificationType => ({
  type,
  find,
  isCurrent: (data, today) => {
    const saved = facts.parse(data);
    return isCurrent?.(saved, today) ?? true;
  },
  describe: (data, today) => describe(facts.parse(data), today),
});
