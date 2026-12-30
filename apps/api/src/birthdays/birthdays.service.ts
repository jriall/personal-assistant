import { Injectable, NotFoundException } from '@nestjs/common';
import { hasChanges } from '../events/event.js';
import { EventsService } from '../events/events.service.js';
import {
  Prisma,
  type Birthday as BirthdayRow,
} from '../generated/prisma/client.js';
import { lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { itemViewSql, sortSql } from '../validation/list.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import { today } from '../validation/today.js';
import type {
  Birthday,
  BirthdayList,
  BirthdaySort,
  CreateBirthday,
  ListBirthdays,
  UpdateBirthday,
} from './birthday.dto.js';
import {
  birthdayArchivedEvent,
  birthdayCreatedEvent,
  birthdayRestoredEvent,
  birthdayUpdatedEvent,
} from './birthday-events.js';
import { checkBirthDate, findNext } from './next-birthday.js';

const toBirthday = (row: BirthdayRow, date: string): Birthday => ({
  id: row.id,
  name: row.name,
  day: row.day,
  month: row.month,
  year: row.year,
  ...findNext(row, date),
  archivedAt: row.archivedAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/**
 * Every method is limited to one user's birthdays. The user's time zone
 * decides which day is today.
 */
@Injectable()
export class BirthdaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  create(
    userId: string,
    timeZone: string,
    { name, day, month, year = null }: CreateBirthday,
  ): Promise<Birthday> {
    const date = today(timeZone);
    checkBirthDate({ day, month, year }, date);
    return this.prisma.$transaction(async (db) => {
      const birthday = await db.birthday.create({
        data: { userId, name, day, month, year },
      });
      await this.events.record(db, userId, birthdayCreatedEvent(birthday));
      return toBirthday(birthday, date);
    });
  }

  /** The soonest first unless sorted, and including archived ones by default. */
  async list(
    userId: string,
    timeZone: string,
    { view, sort, direction, ...paging }: ListBirthdays,
  ): Promise<BirthdayList> {
    const date = today(timeZone);
    const [, month, day] = date.split('-').map(Number);
    // Those already past this year come last. This also puts 29 February in
    // the right place when it is on the 28th.
    const nextDate = Prisma.sql`
      ((month, day) < (${month}::int, ${day}::int), month, day)`;
    const sortColumns: Record<BirthdaySort, Prisma.Sql> = {
      name: Prisma.sql`lower(name)`,
      date: Prisma.sql`(month, day)`,
      nextDate,
    };
    const order = [
      ...(sort ? [sortSql(sortColumns[sort], direction)] : []),
      nextDate,
      Prisma.sql`lower(name)`,
      Prisma.sql`id`,
    ];
    const where = Prisma.sql`
      user_id = ${userId}::uuid
      AND ${itemViewSql(Prisma.sql`archived_at`, view)}`;
    const birthdays = this.prisma.$queryRaw<BirthdayRow[]>`
      SELECT
        id, user_id AS "userId", name, day, month, year,
        archived_at AS "archivedAt", created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM birthdays
      WHERE ${where}
      ORDER BY ${Prisma.join(order)}
      ${pageSql(paging)}`;
    const { items, total } = await findPage(paging, birthdays, async () =>
      toTotal(
        await this.prisma.$queryRaw`
        SELECT count(*)::int AS total FROM birthdays WHERE ${where}`,
      ),
    );
    return { items: items.map((item) => toBirthday(item, date)), total };
  }

  update(
    userId: string,
    timeZone: string,
    id: string,
    { name, day, month, year }: UpdateBirthday,
  ): Promise<Birthday> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      const date = today(timeZone);
      checkBirthDate(
        {
          day: day ?? before.day,
          month: month ?? before.month,
          // Null removes the year.
          year: year === undefined ? before.year : year,
        },
        date,
      );
      const after = await db.birthday.update({
        where: { id, userId },
        data: { name, day, month, year },
      });
      const event = birthdayUpdatedEvent(before, after);
      if (hasChanges(event)) await this.events.record(db, userId, event);
      return toBirthday(after, date);
    });
  }

  archive(userId: string, timeZone: string, id: string): Promise<Birthday> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      const date = today(timeZone);
      // Archiving twice, such as on a retry, keeps the original time.
      if (before.archivedAt) return toBirthday(before, date);
      const after = await db.birthday.update({
        where: { id, userId },
        data: { archivedAt: new Date() },
      });
      await this.events.record(db, userId, birthdayArchivedEvent(after));
      return toBirthday(after, date);
    });
  }

  restore(userId: string, timeZone: string, id: string): Promise<Birthday> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      const date = today(timeZone);
      if (!before.archivedAt) return toBirthday(before, date);
      const after = await db.birthday.update({
        where: { id, userId },
        data: { archivedAt: null },
      });
      await this.events.record(
        db,
        userId,
        birthdayRestoredEvent(before, after),
      );
      return toBirthday(after, date);
    });
  }

  /** Makes simultaneous changes to one birthday take turns, and returns it. */
  private async lock(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
  ): Promise<BirthdayRow> {
    await lockItem(db, userId, 'birthday', id);
    const birthday = await db.birthday.findUnique({ where: { id, userId } });
    // Also used for another user's, so as not to reveal that it exists.
    if (!birthday) throw new NotFoundException('Birthday not found');
    return birthday;
  }
}
