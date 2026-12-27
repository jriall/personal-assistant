import { Injectable, NotFoundException } from '@nestjs/common';
import { AreasService } from '../areas/areas.service.js';
import { ValidationException } from '../errors/validation.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { itemViewSql, sortSql } from '../validation/list.js';
import type {
  Project,
  CreateProject,
  UpdateProject,
  ListProjects,
  ProjectSort,
} from './project.dto.js';

const select = {
  id: true,
  name: true,
  description: true,
  areaId: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
};

const sortColumns: Record<ProjectSort, Prisma.Sql> = {
  name: Prisma.sql`lower(p.name)`,
  area: Prisma.sql`lower(a.name)`,
};

/** Every method is limited to one user's projects. */
@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly areas: AreasService,
  ) {}

  async create(
    userId: string,
    { name, description, areaId }: CreateProject,
  ): Promise<Project> {
    if (areaId) await this.areas.checkCanAddTo(userId, areaId);
    return this.prisma.project.create({
      data: { userId, name, description, areaId },
      select,
    });
  }

  /** Newest first unless sorted, and including archived projects by default. */
  list(
    userId: string,
    { view, areaId, sort, direction }: ListProjects = {},
  ): Promise<Project[]> {
    const filters = [
      Prisma.sql`p.user_id = ${userId}::uuid`,
      itemViewSql(Prisma.sql`p.archived_at`, view),
      ...(areaId ? [Prisma.sql`p.area_id = ${areaId}::uuid`] : []),
    ];
    const order = [
      ...(sort ? [sortSql(sortColumns[sort], direction)] : []),
      Prisma.sql`p.created_at DESC`,
      Prisma.sql`p.id DESC`,
    ];
    return this.prisma.$queryRaw<Project[]>`
      SELECT
        p.id, p.name, p.description, p.area_id AS "areaId", p.archived_at AS "archivedAt",
        p.created_at AS "createdAt", p.updated_at AS "updatedAt"
      FROM projects p
      LEFT JOIN areas a ON a.id = p.area_id
      WHERE ${Prisma.join(filters, ' AND ')}
      ORDER BY ${Prisma.join(order)}`;
  }

  /** Also returns archived projects. */
  async get(userId: string, id: string): Promise<Project> {
    const project = await this.prisma.project.findUnique({
      where: { id, userId },
      select,
    });
    // Also used for another user's project, so as not to reveal that it exists.
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async update(
    userId: string,
    id: string,
    { name, description, areaId }: UpdateProject,
  ): Promise<Project> {
    const project = await this.get(userId, id);
    // A project already in an archived area may stay there.
    if (areaId && areaId !== project.areaId) {
      await this.areas.checkCanAddTo(userId, areaId);
    }
    return this.prisma.project.update({
      where: { id, userId },
      data: { name, description, areaId },
      select,
    });
  }

  async archive(userId: string, id: string): Promise<Project> {
    // Archiving twice, such as on a retry, keeps the original time.
    await this.prisma.project.updateMany({
      where: { id, userId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    return this.get(userId, id);
  }

  async restore(userId: string, id: string): Promise<Project> {
    await this.prisma.project.updateMany({
      where: { id, userId, archivedAt: { not: null } },
      data: { archivedAt: null },
    });
    return this.get(userId, id);
  }

  /** Rejects a request that would put something in this project if it cannot. */
  async checkCanAddTo(
    userId: string,
    id: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const project = await db.project.findUnique({
      where: { id, userId },
      select: { archivedAt: true },
    });
    if (project?.archivedAt === null) return;
    const message = project ? 'Project is archived' : 'Project not found';
    throw new ValidationException([
      { field: 'projectId', messages: [message] },
    ]);
  }
}
