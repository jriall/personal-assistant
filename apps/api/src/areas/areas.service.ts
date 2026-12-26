import { Injectable, NotFoundException } from '@nestjs/common';
import { ValidationException } from '../errors/validation.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Area, CreateArea, UpdateArea } from './area.dto.js';

const select = {
  id: true,
  name: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
};

/** Every method is limited to one user's areas. */
@Injectable()
export class AreasService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, { name }: CreateArea): Promise<Area> {
    return this.prisma.area.create({ data: { userId, name }, select });
  }

  /** Newest first, including archived areas. */
  list(userId: string): Promise<Area[]> {
    return this.prisma.area.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select,
    });
  }

  /** Also returns archived areas. */
  async get(userId: string, id: string): Promise<Area> {
    const area = await this.prisma.area.findUnique({
      where: { id, userId },
      select,
    });
    // Also used for another user's area, so as not to reveal that it exists.
    if (!area) throw new NotFoundException('Area not found');
    return area;
  }

  async update(
    userId: string,
    id: string,
    { name }: UpdateArea,
  ): Promise<Area> {
    await this.prisma.area.updateMany({
      where: { id, userId },
      data: { name },
    });
    return this.get(userId, id);
  }

  async archive(userId: string, id: string): Promise<Area> {
    // Archiving twice, such as on a retry, keeps the original time.
    await this.prisma.area.updateMany({
      where: { id, userId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    return this.get(userId, id);
  }

  async restore(userId: string, id: string): Promise<Area> {
    await this.prisma.area.updateMany({
      where: { id, userId, archivedAt: { not: null } },
      data: { archivedAt: null },
    });
    return this.get(userId, id);
  }

  /** Rejects a request that would put something in this area if it cannot. */
  async checkCanAddTo(
    userId: string,
    id: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const area = await db.area.findUnique({
      where: { id, userId },
      select: { archivedAt: true },
    });
    if (area?.archivedAt === null) return;
    const message = area ? 'Area is archived' : 'Area not found';
    throw new ValidationException([{ field: 'areaId', messages: [message] }]);
  }
}
