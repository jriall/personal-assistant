import { Injectable, Logger } from '@nestjs/common';
import { describeError } from '../errors/describe-error.js';
import { EventsService } from '../events/events.service.js';
import { HabitsService } from '../habits/habits.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PushService } from '../push/push.service.js';
import { endOfDay } from './end-of-day.js';
import { describeHabitsLeft } from './habit-reminder.js';
import { reminderSentEvent } from './reminder-events.js';

/** Decides what to remind each user of. The schedule in infra/ decides when. */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly habits: HabitsService,
    private readonly push: PushService,
  ) {}

  /**
   * Fails if any phone could not be reached, so that Cloud Scheduler tries
   * again. A phone that already has the reminder then gets it a second time in
   * place of the first.
   */
  async run(): Promise<void> {
    const users = await this.prisma.user.findMany({
      select: { id: true, timeZone: true },
    });
    let failed = 0;
    for (const { id, timeZone } of users) {
      try {
        failed += await this.remindOfHabits(id, timeZone);
      } catch (error) {
        this.logger.error(`A reminder failed: ${describeError(error)}`);
        failed += 1;
      }
    }
    if (failed > 0) throw new Error('Some reminders were not sent');
  }

  /** Returns how many phones could not be reached. */
  private async remindOfHabits(
    userId: string,
    timeZone: string,
  ): Promise<number> {
    const { items } = await this.habits.list(userId, timeZone, {
      view: 'active',
    });
    const left = describeHabitsLeft(items);
    // Each run says what it did, because one that sends nothing also succeeds.
    if (!left) {
      this.logger.log('Habit reminder: not sent, because none are left');
      return 0;
    }
    const { accepted, unregistered, failed } = await this.push.send(userId, {
      title: left.title,
      category: 'habits',
      screen: 'habits',
      tag: 'habits',
      // "Today" would then be wrong.
      expiresAt: endOfDay(timeZone, new Date()),
    });
    const phones = accepted + unregistered + failed;
    this.logger.log(
      `Habit reminder: ${left.count} left, ${phones} phones, ${accepted} accepted, ${unregistered} unregistered, ${failed} failed`,
    );
    if (accepted > 0) {
      await this.events.record(
        this.prisma,
        userId,
        reminderSentEvent({ kind: 'habits', count: left.count }),
      );
    }
    return failed;
  }
}
