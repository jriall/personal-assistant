import { Injectable, NotFoundException } from '@nestjs/common';
import { ValidationException } from '../errors/validation.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { imagesSql, itemImages } from '../images/image-rows.js';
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

const select = {
  id: true,
  name: true,
  description: true,
  images: itemImages,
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
      await this.events.itemCreated(db, userId, 'area', area.id);
      return area;
    });
  }

  /** Newest first unless sorted, and including archived areas by default. */
  list(
    userId: string,
    { view, sort, direction, ...paging }: ListAreas,
  ): Promise<AreaList> {
    const order = [
      // The name is the only choice.
      ...(sort ? [sortSql(Prisma.sql`lower(name)`, direction)] : []),
      Prisma.sql`created_at DESC`,
      Prisma.sql`id DESC`,
    ];
    const where = Prisma.sql`
      user_id = ${userId}::uuid
      AND ${itemViewSql(Prisma.sql`archived_at`, view)}`;
    const areas = this.prisma.$queryRaw<Area[]>`
      SELECT
        id, name, description,
        ${imagesSql(Prisma.sql`i.area_id`, Prisma.sql`areas.id`)},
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
    return area;
  }

  update(
    userId: string,
    id: string,
    { name, description }: UpdateArea,
  ): Promise<Area> {
    return this.events.changeItem(userId, 'area', id, 'updated', async (db) => {
      await db.area.updateMany({
        where: { id, userId },
        data: { name, description },
      });
      return this.get(userId, id, db);
    });
  }

  archive(userId: string, id: string): Promise<Area> {
    return this.events.changeItem(
      userId,
      'area',
      id,
      'archived',
      async (db) => {
        // Archiving twice, such as on a retry, keeps the original time.
        await db.area.updateMany({
          where: { id, userId, archivedAt: null },
          data: { archivedAt: new Date() },
        });
        return this.get(userId, id, db);
      },
    );
  }

  restore(userId: string, id: string): Promise<Area> {
    return this.events.changeItem(
      userId,
      'area',
      id,
      'restored',
      async (db) => {
        await db.area.updateMany({
          where: { id, userId, archivedAt: { not: null } },
          data: { archivedAt: null },
        });
        return this.get(userId, id, db);
      },
    );
  }

  /** Rejects a request that would put something in this area if it cannot. */
  async checkCanAddTo(
    userId: string,
    id: string,
    db: Prisma.TransactionClient = this.prisma,
    /** The field of the request that chose the area. */
    field = 'areaId',
  ): Promise<void> {
    const area = await db.area.findUnique({
      where: { id, userId },
      select: { archivedAt: true },
    });
    if (area?.archivedAt === null) return;
    const message = area ? 'Area is archived' : 'Area not found';
    throw new ValidationException([{ field, messages: [message] }]);
  }
}
