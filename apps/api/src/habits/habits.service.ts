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
import type { ItemView } from '../validation/list.js';
import { today } from '../validation/today.js';
import {
  toChart,
  toHabit,
  toHabitDays,
  toHabitsHistory,
} from './describe-habit.js';
import {
  habitDayCreatedEvent,
  habitDayUpdatedEvent,
} from './habit-day-events.js';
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
  type HabitRow,
} from './habit-row.js';
import type {
  CreateHabit,
  Habit,
  HabitList,
  ListHabits,
  UpdateHabit,
} from './habit.dto.js';
import {
  WEEKS_DEFAULT,
  type HabitDayParams,
  type HabitDays,
  type HabitDaysList,
  type HabitDaysRange,
  type HabitHistory,
  type HabitsHistory,
  type HabitsHistoryQuery,
  type SetHabitDay,
} from './habit-results.dto.js';
import { countDays } from './period.js';
import { changeTarget } from './target.js';

/** Enough for any three months. */
const RANGE_MAX = 92;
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
        const event = habitCreatedEvent({
          ...habit,
          pauses: [],
          days: [],
        });
        await this.events.record(db, userId, event);
      });
    } catch (error) {
      if (!isDuplicate(error)) throw error;
    }
    const created = await this.find(this.prisma, userId, id);
    // IDs are shared, so it may be another user's. This does not say whose.
    if (!created) throw new ConflictException('This ID is already used');
    return toHabit(created, today(timeZone));
  }

  /**
   * Daily habits first, then weekly and monthly ones, each with the oldest
   * first. Never a page, because the clients show them all at once.
   */
  async list(
    userId: string,
    timeZone: string,
    { view }: ListHabits,
  ): Promise<HabitList> {
    const rows = await this.findAll(userId, view);
    const items = rows.map((row) => toHabit(row, today(timeZone)));
    return { items, total: items.length };
  }

  /** Also returns one that is archived. */
  async get(userId: string, timeZone: string, id: string): Promise<Habit> {
    const habit = await this.find(this.prisma, userId, id);
    if (!habit) throw notFound();
    return toHabit(habit, today(timeZone));
  }

  update(
    userId: string,
    timeZone: string,
    id: string,
    { targetAmount, targetPeriod, ...input }: UpdateHabit,
  ): Promise<Habit> {
    return this.change(
      userId,
      timeZone,
      id,
      habitUpdatedEvent,
      async (db, before) => {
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
      },
    );
  }

  /**
   * Sets how much was done on a day, so that sending it again changes nothing.
   * Also works while the habit is paused, for a day that was forgotten.
   */
  setDay(
    userId: string,
    timeZone: string,
    { id, date }: HabitDayParams,
    { amount }: SetHabitDay,
  ): Promise<Habit> {
    return this.prisma.$transaction(async (db) => {
      const habit = await this.lock(db, userId, id);
      checkNotArchived(habit);
      const currentDate = today(timeZone);
      const { startedOn } = toHabit(habit, currentDate);
      if (date > currentDate) {
        throw invalid('date', 'This day has not started yet');
      }
      if (date < startedOn) {
        throw invalid('date', 'The habit had not started on this day');
      }
      if (habit.unit === null && !Number.isInteger(amount)) {
        throw invalid('amount', 'This must be a whole number of times');
      }
      const key = { habitId: id, date: toDatabaseDate(date) };
      const before = habit.days.find(
        (day) => fromDatabaseDate(day.date) === date,
      );
      if (!before && amount > 0) {
        const day = await db.habitDay.create({ data: { ...key, amount } });
        await this.events.record(db, userId, habitDayCreatedEvent(day));
      } else if (before && before.amount.toNumber() !== amount) {
        const after = await db.habitDay.update({
          where: { id: before.id },
          data: { amount },
        });
        const event = habitDayUpdatedEvent(before, after);
        await this.events.record(db, userId, event);
      }
      return toHabit(await this.lock(db, userId, id), currentDate);
    });
  }

  /** The days of every active habit. */
  async listDays(
    userId: string,
    timeZone: string,
    { from, to }: HabitDaysRange,
  ): Promise<HabitDaysList> {
    checkRange(from, to);
    const rows = await this.findAll(userId, 'active');
    return {
      items: rows.map((row) => toHabitDays(row, today(timeZone), from, to)),
    };
  }

  async getDays(
    userId: string,
    timeZone: string,
    id: string,
    { from, to }: HabitDaysRange,
  ): Promise<HabitDays> {
    checkRange(from, to);
    const row = await this.find(this.prisma, userId, id);
    if (!row) throw notFound();
    return toHabitDays(row, today(timeZone), from, to);
  }

  async getHistory(
    userId: string,
    timeZone: string,
    id: string,
  ): Promise<HabitHistory> {
    const row = await this.find(this.prisma, userId, id);
    if (!row) throw notFound();
    return { results: toChart(row, today(timeZone)) };
  }

  /** Leaves out archived habits. */
  async getHabitsHistory(
    userId: string,
    timeZone: string,
    { weeks = WEEKS_DEFAULT }: HabitsHistoryQuery,
  ): Promise<HabitsHistory> {
    const rows = await this.findAll(userId, 'active');
    return toHabitsHistory(rows, today(timeZone), weeks);
  }

  /** Counts from today, until it is resumed. */
  pause(userId: string, timeZone: string, id: string): Promise<Habit> {
    return this.change(
      userId,
      timeZone,
      id,
      habitPausedEvent,
      async (db, before) => {
        checkNotArchived(before);
        // Doing any of these twice, such as on a retry, changes nothing.
        if (pausedOn(before)) return;
        await this.startPause(db, before, 'paused', today(timeZone));
      },
    );
  }

  /** Today counts again. */
  resume(userId: string, timeZone: string, id: string): Promise<Habit> {
    return this.change(
      userId,
      timeZone,
      id,
      habitResumedEvent,
      async (db, before) => {
        checkNotArchived(before);
        await this.endPause(db, before, 'paused', today(timeZone));
      },
    );
  }

  /** Time in the archive counts as paused, so that restoring keeps a streak. */
  archive(userId: string, timeZone: string, id: string): Promise<Habit> {
    return this.change(
      userId,
      timeZone,
      id,
      habitArchivedEvent,
      async (db, before) => {
        if (before.archivedAt) return;
        await db.habit.update({
          where: { id, userId },
          data: { archivedAt: new Date() },
        });
        await this.startPause(db, before, 'archived', today(timeZone));
      },
    );
  }

  /** One that was paused is still paused. */
  restore(userId: string, timeZone: string, id: string): Promise<Habit> {
    return this.change(
      userId,
      timeZone,
      id,
      habitRestoredEvent,
      async (db, before) => {
        if (!before.archivedAt) return;
        await db.habit.update({
          where: { id, userId },
          data: { archivedAt: null },
        });
        await this.endPause(db, before, 'archived', today(timeZone));
      },
    );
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
    timeZone: string,
    id: string,
    toEvent: (
      before: HabitRow,
      after: HabitRow,
    ) => BaseEvent & { data: { changes: object } },
    run: (db: Prisma.TransactionClient, before: HabitRow) => Promise<void>,
  ): Promise<Habit> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      await run(db, before);
      const after = await this.find(db, userId, id);
      if (!after) throw notFound();
      const event = toEvent(before, after);
      if (hasChanges(event)) await this.events.record(db, userId, event);
      return toHabit(after, today(timeZone));
    });
  }

  /** Makes simultaneous changes to one habit take turns, and returns it. */
  private async lock(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
  ): Promise<HabitRow> {
    await lockItem(db, userId, 'habit', id);
    const habit = await this.find(db, userId, id);
    if (!habit) throw notFound();
    return habit;
  }

  /** In the order that every list of habits has. */
  private async findAll(userId: string, view?: ItemView) {
    const rows = await this.prisma.habit.findMany({
      where: {
        userId,
        ...(view && { archivedAt: view === 'active' ? null : { not: null } }),
      },
      include: habitInclude,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const rank = (row: HabitRow) => PERIODS.indexOf(newestTarget(row).period);
    return rows.sort((a, b) => rank(a) - rank(b));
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
      days: await db.habitDay.findMany({ where }),
    };
  }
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

function checkRange(from: string, to: string) {
  if (to < from) throw invalid('to', 'This is before the first day');
  if (countDays(from, to) > RANGE_MAX) {
    throw invalid('to', `Ask for at most ${RANGE_MAX} days`);
  }
}

function checkNotArchived({ archivedAt }: HabitRow) {
  if (archivedAt) {
    throw new ConflictException('This habit is archived, so restore it first');
  }
}

const invalid = (field: string, message: string) =>
  new ValidationException([{ field, messages: [message] }]);

// Also used for another user's, so as not to reveal that it exists.
const notFound = () => new NotFoundException('Habit not found');
