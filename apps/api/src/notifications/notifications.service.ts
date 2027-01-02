import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { describeError } from '../errors/describe-error.js';
import { EventsService } from '../events/events.service.js';
import type {
  Notification as NotificationRow,
  Prisma,
} from '../generated/prisma/client.js';
import { PlantaService } from '../planta/planta.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Task } from '../tasks/task.dto.js';
import { TasksService } from '../tasks/tasks.service.js';
import { today } from '../validation/today.js';
import type { Notification, NotificationList } from './notification.dto.js';
import {
  notificationCreatedEvent,
  notificationDismissedEvent,
} from './notification-events.js';
import type { Due } from './notification-type.js';
import { TYPES } from './notification-types.js';

/** The user's time zone decides which day is today. */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly tasks: TasksService,
    private readonly planta: PlantaService,
  ) {}

  /** Every one that is current and not dismissed, the newest first. */
  async list(userId: string, timeZone: string): Promise<NotificationList> {
    const rows = await this.prisma.notification.findMany({
      where: { userId, dismissedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const date = today(timeZone);
    return { items: rows.flatMap((row) => this.toNotification(row, date)) };
  }

  /**
   * Dismisses those that are the user's and not yet dismissed, for good. No rule
   * is checked first, so they do not need to be locked: a simultaneous request
   * waits for this one, and then finds nothing left to dismiss.
   */
  dismiss(userId: string, ids: string[]): Promise<void> {
    return this.prisma.$transaction(async (db) => {
      await this.dismissIn(db, userId, ids);
    });
  }

  /**
   * Adds the task that a notification suggests to Next, and dismisses the
   * notification. Dismissing it first makes simultaneous requests take turns,
   * so that only one of them adds a task. Throwing undoes it.
   */
  addTask(userId: string, timeZone: string, id: string): Promise<Task> {
    const date = today(timeZone);
    return this.prisma.$transaction(async (db) => {
      const [row] = await this.dismissIn(db, userId, [id]);
      const title = row && this.toNotification(row, date)[0]?.taskTitle;
      if (!title) {
        // Also used for another user's, so as not to reveal that it exists.
        throw new NotFoundException(
          'This notification was dismissed, or has no task to add',
        );
      }
      return this.tasks.createIn(db, userId, { title, action: 'next' });
    });
  }

  /** Returns only those that were not already dismissed. */
  private async dismissIn(
    db: Prisma.TransactionClient,
    userId: string,
    ids: string[],
  ): Promise<NotificationRow[]> {
    const dismissed = await db.notification.updateManyAndReturn({
      where: { userId, id: { in: ids }, dismissedAt: null },
      data: { dismissedAt: new Date() },
    });
    for (const row of dismissed) {
      await this.events.record(db, userId, notificationDismissedEvent(row));
    }
    return dismissed;
  }

  /**
   * Creates whatever is due for every user. Checking again changes nothing. One
   * type failing does not stop the others, but the check then fails too, so that
   * it is noticed and tried again.
   */
  async check(): Promise<void> {
    const users = await this.prisma.user.findMany({
      select: { id: true, timeZone: true },
    });
    const errors: unknown[] = [];
    for (const { id: userId, timeZone } of users) {
      const date = today(timeZone);
      // Outside the transactions below, which should not wait for Planta.
      try {
        await this.planta.count(userId, date);
      } catch (error) {
        this.logger.error(`Counting plants failed: ${describeError(error)}`);
        errors.push(error);
      }
      const start = Date.now();
      for (const [index, { type, find }] of TYPES.entries()) {
        try {
          await this.prisma.$transaction(async (db) => {
            const due = await find(db, userId, date);
            // A millisecond apart, because the order must not depend on speed.
            const createdAt = new Date(start + index);
            await this.create(db, userId, type, due, createdAt);
          });
        } catch (error) {
          this.logger.error(`Checking ${type} failed: ${describeError(error)}`);
          errors.push(error);
        }
      }
    }
    if (errors.length > 0) {
      throw new AggregateError(errors, 'Some notifications were not checked');
    }
  }

  /** Leaves out any that exist, even if they have been dismissed. */
  private async create(
    db: Prisma.TransactionClient,
    userId: string,
    type: string,
    due: Due[],
    createdAt: Date,
  ): Promise<void> {
    if (due.length === 0) return;
    const created = await db.notification.createManyAndReturn({
      data: due.map(({ key, data }) => ({
        userId,
        type,
        key,
        data,
        createdAt,
      })),
      skipDuplicates: true,
    });
    for (const row of created) {
      await this.events.record(db, userId, notificationCreatedEvent(row));
    }
  }

  /**
   * Nothing if it was only for an earlier day. Nothing either if this version
   * cannot describe it, such as after going back to one from before its type was
   * added. The rest of the list must still load.
   */
  private toNotification(row: NotificationRow, date: string): Notification[] {
    const { id, type, data, createdAt } = row;
    try {
      const found = TYPES.find((known) => known.type === type);
      if (!found) throw new Error('Unknown type');
      if (!found.isCurrent(data, date)) return [];
      const wording = found.describe(data, date);
      const { emoji, text, taskTitle = null, link = null } = wording;
      return [{ id, type, emoji, text, taskTitle, link, createdAt }];
    } catch {
      // Without the error, which could repeat a name.
      this.logger.warn(`Left out a notification of type ${type}`);
      return [];
    }
  }
}
