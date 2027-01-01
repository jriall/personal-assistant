import { Injectable, NotFoundException } from '@nestjs/common';
import { ValidationException } from '../errors/validation.js';
import { hasChanges } from '../events/event.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  attachmentsSql,
  itemAttachments,
} from '../attachments/attachment-rows.js';
import { coverSql, itemCovers, withCover } from '../covers/cover-rows.js';
import { imagesSql, itemImages } from '../images/image-rows.js';
import { holdItem, lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { itemViewSql, sortSql } from '../validation/list.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import type {
  Area,
  AreaList,
  CreateArea,
  UpdateArea,
  ListAreas,
} from './area.dto.js';
import {
  areaArchivedEvent,
  areaCreatedEvent,
  areaRestoredEvent,
  areaUpdatedEvent,
} from './area-events.js';

const select = {
  id: true,
  name: true,
  description: true,
  covers: itemCovers,
  images: itemImages,
  attachments: itemAttachments,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
};

/** Every method is limited to one user's areas. */
@Injectable()
export class AreasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  create(userId: string, { name, description }: CreateArea): Promise<Area> {
    return this.prisma.$transaction(async (db) => {
      const area = await db.area.create({
        data: { userId, name, description },
        select,
      });
      await this.events.record(db, userId, areaCreatedEvent(area));
      return withCover(area);
    });
  }

  /** From A to Z unless sorted, and including archived areas by default. */
  list(
    userId: string,
    { view, direction, ...paging }: ListAreas,
  ): Promise<AreaList> {
    const order = [
      // The name is the only choice of sort, and also the default.
      sortSql(Prisma.sql`lower(name)`, direction),
      Prisma.sql`created_at DESC`,
      Prisma.sql`id DESC`,
    ];
    const where = Prisma.sql`
      user_id = ${userId}::uuid
      AND ${itemViewSql(Prisma.sql`archived_at`, view)}`;
    const areas = this.prisma.$queryRaw<Area[]>`
      SELECT
        id, name, description,
        ${coverSql(Prisma.sql`cov.area_id`, Prisma.sql`areas.id`)},
        ${imagesSql(Prisma.sql`i.area_id`, Prisma.sql`areas.id`)},
        ${attachmentsSql(Prisma.sql`att.area_id`, Prisma.sql`areas.id`)},
        archived_at AS "archivedAt", created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM areas
      WHERE ${where}
      ORDER BY ${Prisma.join(order)}
      ${pageSql(paging)}`;
    return findPage(paging, areas, async () =>
      toTotal(
        await this.prisma.$queryRaw`
        SELECT count(*)::int AS total FROM areas WHERE ${where}`,
      ),
    );
  }

  /** Also returns archived areas. */
  async get(
    userId: string,
    id: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<Area> {
    const area = await db.area.findUnique({
      where: { id, userId },
      select,
    });
    // Also used for another user's area, so as not to reveal that it exists.
    if (!area) throw new NotFoundException('Area not found');
    return withCover(area);
  }

  update(
    userId: string,
    id: string,
    { name, description }: UpdateArea,
  ): Promise<Area> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      const after = await db.area.update({
        where: { id, userId },
        data: { name, description },
        select,
      });
      const event = areaUpdatedEvent(before, after);
      if (hasChanges(event)) await this.events.record(db, userId, event);
      return withCover(after);
    });
  }

  archive(userId: string, id: string): Promise<Area> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      // Archiving twice, such as on a retry, keeps the original time.
      if (before.archivedAt) return before;
      const after = await db.area.update({
        where: { id, userId },
        data: { archivedAt: new Date() },
        select,
      });
      await this.events.record(db, userId, areaArchivedEvent(after));
      return withCover(after);
    });
  }

  restore(userId: string, id: string): Promise<Area> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      if (!before.archivedAt) return before;
      const after = await db.area.update({
        where: { id, userId },
        data: { archivedAt: null },
        select,
      });
      await this.events.record(db, userId, areaRestoredEvent(before, after));
      return withCover(after);
    });
  }

  /** Makes simultaneous changes to the same area take turns, and returns it. */
  private async lock(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
  ): Promise<Area> {
    await lockItem(db, userId, 'area', id);
    return this.get(userId, id, db);
  }

  /**
   * Rejects a request that would put something in this area if it cannot. It
   * then cannot be archived until the transaction ends.
   */
  async checkCanAddTo(
    userId: string,
    id: string,
    db: Prisma.TransactionClient,
    /** The field of the request that chose the area. */
    field = 'areaId',
  ): Promise<void> {
    await holdItem(db, userId, 'area', id);
    const area = await db.area.findUnique({
      where: { id, userId },
      select: { archivedAt: true },
    });
    if (area?.archivedAt === null) return;
    const message = area ? 'Area is archived' : 'Area not found';
    throw new ValidationException([{ field, messages: [message] }]);
  }
}
