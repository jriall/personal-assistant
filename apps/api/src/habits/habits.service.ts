import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ValidationException } from '../errors/validation.js';
import { hasChanges, type BaseEvent } from '../events/event.js';
import { EventsService } from '../events/events.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { HabitPauseReason } from '../generated/prisma/enums.js';
import { isDuplicate } from '../prisma/is-duplicate.js';
import { lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { fromDatabaseDate, toDatabaseDate } from '../validation/date.js';
import { today } from '../validation/today.js';
import {
  habitArchivedEvent,
  habitCreatedEvent,
  habitPausedEvent,
  habitRestoredEvent,
  habitResumedEvent,
  habitUpdatedEvent,
} from './habit-events.js';
import {
  habitInclude,
  newestTarget,
  pausedOn,
  toTargets,
  type HabitRow,
} from './habit-row.js';
import type {
  CreateHabit,
  Habit,
  HabitList,
  ListHabits,
  UpdateHabit,
} from './habit.dto.js';
import { changeTarget } from './target.js';

const PERIODS = ['day', 'week', 'month'];

/**
 * Every method is limited to one user's habits. The user's time zone decides
 * which day is today.
 */
@Injectable()
export class HabitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  /** Creates one, or returns what an earlier attempt did. */
  async create(
    userId: string,
    timeZone: string,
    { id, targetAmount, targetPeriod, ...input }: CreateHabit,
  ): Promise<Habit> {
    checkAmounts(input.unit ?? null, { step: input.step, targetAmount });
    try {
      await this.prisma.$transaction(async (db) => {
        if (await db.habit.findUnique({ where: { id } })) return;
        const habit = await db.habit.create({
          data: {
            id,
            userId,
            ...input,
            targets: {
              create: {
                startsOn: toDatabaseDate(today(timeZone)),
                amount: targetAmount,
                period: targetPeriod,
              },
            },
          },
          include: { targets: true },
        });
        const event = habitCreatedEvent({ ...habit, pauses: [] });
        await this.events.record(db, userId, event);
      });
    } catch (error) {
      if (!isDuplicate(error)) throw error;
    }
    const created = await this.find(this.prisma, userId, id);
    // IDs are shared, so it may be another user's. This does not say whose.
    if (!created) throw new ConflictException('This ID is already used');
    return toHabit(created);
  }

  /**
   * Daily habits first, then weekly and monthly ones, each with the oldest
   * first. Never a page, because the clients show them all at once.
   */
  async list(userId: string, { view }: ListHabits): Promise<HabitList> {
    const rows = await this.prisma.habit.findMany({
      where: {
        userId,
        ...(view && { archivedAt: view === 'active' ? null : { not: null } }),
      },
      include: habitInclude,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const items = rows
      .map(toHabit)
      .sort(
        (a, b) =>
          PERIODS.indexOf(a.targetPeriod) - PERIODS.indexOf(b.targetPeriod),
      );
    return { items, total: items.length };
  }

  /** Also returns one that is archived. */
  async get(userId: string, id: string): Promise<Habit> {
    const habit = await this.find(this.prisma, userId, id);
    if (!habit) throw notFound();
    return toHabit(habit);
  }

  update(
    userId: string,
    timeZone: string,
    id: string,
    { targetAmount, targetPeriod, ...input }: UpdateHabit,
  ): Promise<Habit> {
    return this.change(userId, id, habitUpdatedEvent, async (db, before) => {
      if (input.unit && !before.unit) {
        throw invalid('unit', 'This habit counts how many times it was done');
      }
      checkAmounts(before.unit, { step: input.step, targetAmount });
      await db.habit.update({ where: { id, userId }, data: input });

      const newest = newestTarget(before);
      const changes = { amount: targetAmount, period: targetPeriod };
      const change = changeTarget(newest, changes, today(timeZone));
      if (!change) return;
      const { startsOn, amount, period } = change.target;
      const key = { habitId: id, startsOn: toDatabaseDate(startsOn) };
      await db.habitTarget.upsert({
        where: { habitId_startsOn: key },
        create: { ...key, amount, period },
        update: { amount, period },
      });
    });
  }

  /** Counts from today, until it is resumed. */
  pause(userId: string, timeZone: string, id: string): Promise<Habit> {
    return this.change(userId, id, habitPausedEvent, async (db, before) => {
      checkNotArchived(before);
      // Doing any of these twice, such as on a retry, changes nothing.
      if (pausedOn(before)) return;
      await this.startPause(db, before, 'paused', today(timeZone));
    });
  }

  /** Today counts again. */
  resume(userId: string, timeZone: string, id: string): Promise<Habit> {
    return this.change(userId, id, habitResumedEvent, async (db, before) => {
      checkNotArchived(before);
      await this.endPause(db, before, 'paused', today(timeZone));
    });
  }

  /** Time in the archive counts as paused, so that restoring keeps a streak. */
  archive(userId: string, timeZone: string, id: string): Promise<Habit> {
    return this.change(userId, id, habitArchivedEvent, async (db, before) => {
      if (before.archivedAt) return;
      await db.habit.update({
        where: { id, userId },
        data: { archivedAt: new Date() },
      });
      await this.startPause(db, before, 'archived', today(timeZone));
    });
  }

  /** One that was paused is still paused. */
  restore(userId: string, timeZone: string, id: string): Promise<Habit> {
    return this.change(userId, id, habitRestoredEvent, async (db, before) => {
      if (!before.archivedAt) return;
      await db.habit.update({
        where: { id, userId },
        data: { archivedAt: null },
      });
      await this.endPause(db, before, 'archived', today(timeZone));
    });
  }

  /**
   * Continues a pause that ended today, so that undoing that restores exactly
   * what there was.
   */
  private async startPause(
    db: Prisma.TransactionClient,
    { id: habitId, pauses }: HabitRow,
    reason: HabitPauseReason,
    date: string,
  ) {
    const last = pauses.findLast((pause) => pause.reason === reason);
    if (last?.resumedOn && fromDatabaseDate(last.resumedOn) >= date) {
      await db.habitPause.update({
        where: { id: last.id },
        data: { resumedOn: null },
      });
    } else {
      const startsOn = toDatabaseDate(date);
      await db.habitPause.create({ data: { habitId, reason, startsOn } });
    }
  }

  /** One that started today is kept without any days, as nothing is deleted. */
  private async endPause(
    db: Prisma.TransactionClient,
    { pauses }: HabitRow,
    reason: HabitPauseReason,
    date: string,
  ) {
    const open = pauses.find(
      (pause) => pause.reason === reason && !pause.resumedOn,
    );
    if (!open) return;
    const today = toDatabaseDate(date);
    // The start can be later, if the user's time zone has changed since.
    const resumedOn = today > open.startsOn ? today : open.startsOn;
    await db.habitPause.update({
      where: { id: open.id },
      data: { resumedOn },
    });
  }

  /** Locks a habit, changes it, and records that if anything is different. */
  private change(
    userId: string,
    id: string,
    toEvent: (
      before: HabitRow,
      after: HabitRow,
    ) => BaseEvent & { data: { changes: object } },
    run: (db: Prisma.TransactionClient, before: HabitRow) => Promise<void>,
  ): Promise<Habit> {
    return this.prisma.$transaction(async (db) => {
      await lockItem(db, userId, 'habit', id);
      const before = await this.find(db, userId, id);
      if (!before) throw notFound();
      await run(db, before);
      const after = await this.find(db, userId, id);
      if (!after) throw notFound();
      const event = toEvent(before, after);
      if (hasChanges(event)) await this.events.record(db, userId, event);
      return toHabit(after);
    });
  }

  private async find(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
  ): Promise<HabitRow | null> {
    const habit = await db.habit.findUnique({ where: { id, userId } });
    if (!habit) return null;
    // Prisma would ask for these at the same time, but a transaction can only
    // run one query at once.
    const { targets, pauses } = habitInclude;
    const where = { habitId: id };
    return {
      ...habit,
      targets: await db.habitTarget.findMany({ where, ...targets }),
      pauses: await db.habitPause.findMany({ where, ...pauses }),
    };
  }
}

function toHabit(row: HabitRow): Habit {
  const target = newestTarget(row);
  const [first = target] = toTargets(row);
  return {
    id: row.id,
    name: row.name,
    reason: row.reason,
    unit: row.unit,
    step: row.step.toNumber(),
    targetAmount: target.amount,
    targetPeriod: target.period,
    startedOn: first.startsOn,
    pausedOn: pausedOn(row),
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Something without a unit is done a whole number of times, one by one. */
function checkAmounts(
  unit: string | null,
  { step, targetAmount }: { step?: number; targetAmount?: number },
) {
  if (unit !== null) return;
  if (step !== undefined && step !== 1) {
    throw invalid('step', 'Only a habit with a unit can have a step');
  }
  if (targetAmount !== undefined && !Number.isInteger(targetAmount)) {
    throw invalid('targetAmount', 'This must be a whole number of times');
  }
}

function checkNotArchived({ archivedAt }: HabitRow) {
  if (archivedAt) {
    throw new ConflictException(
      'This habit is archived, so it cannot be paused or resumed',
    );
  }
}

const invalid = (field: string, message: string) =>
  new ValidationException([{ field, messages: [message] }]);

// Also used for another user's, so as not to reveal that it exists.
const notFound = () => new NotFoundException('Habit not found');
