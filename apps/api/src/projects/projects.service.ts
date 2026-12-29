import { Injectable, NotFoundException } from '@nestjs/common';
import { AreasService } from '../areas/areas.service.js';
import { ValidationException } from '../errors/validation.js';
import { hasChanges } from '../events/event.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { imagesSql, itemImages } from '../images/image-rows.js';
import { holdItem, lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { fromDatabaseDate, toDatabaseDate } from '../validation/date.js';
import { itemViewSql, sortSql } from '../validation/list.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import { today } from '../validation/today.js';
import type {
  Project,
  CreateProject,
  UpdateProject,
  ListProjects,
  ProjectDue,
  ProjectList,
  ProjectSort,
} from './project.dto.js';
import {
  projectArchivedEvent,
  projectCreatedEvent,
  projectRestoredEvent,
  projectUpdatedEvent,
} from './project-events.js';

const select = {
  id: true,
  name: true,
  description: true,
  status: true,
  dueDate: true,
  areaId: true,
  images: itemImages,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProjectSelect;

type ProjectRow = Prisma.ProjectGetPayload<{ select: typeof select }>;

const toProject = (project: ProjectRow): Project => ({
  ...project,
  dueDate: project.dueDate && fromDatabaseDate(project.dueDate),
});

/** Leaves alone a date that is null or omitted. */
const toDueDate = (date?: string | null) => date && toDatabaseDate(date);

/** Statuses sort in the order the schema lists them. */
const sortColumns: Record<ProjectSort, Prisma.Sql> = {
  name: Prisma.sql`lower(p.name)`,
  status: Prisma.sql`p.status`,
  dueDate: Prisma.sql`p.due_date`,
  area: Prisma.sql`lower(a.name)`,
};

/** Finished and archived projects are never due, as in the clients. */
const isOpen = Prisma.sql`(
  p.archived_at IS NULL AND p.status NOT IN ('done', 'not_doing')
)`;

function dueSql(due: ProjectDue, currentDate: string): Prisma.Sql {
  const date = Prisma.sql`${currentDate}::date`;
  switch (due) {
    case 'overdue':
      return Prisma.sql`(${isOpen} AND p.due_date <= ${date})`;
    case 'within_week':
      return Prisma.sql`(
        ${isOpen} AND p.due_date BETWEEN ${date} AND ${date} + 7
      )`;
    case 'none':
      return Prisma.sql`p.due_date IS NULL`;
  }
}

/** Every method is limited to one user's projects. */
@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly areas: AreasService,
  ) {}

  create(
    userId: string,
    { name, description, status, dueDate, areaId }: CreateProject,
  ): Promise<Project> {
    return this.prisma.$transaction(async (db) => {
      if (areaId) await this.areas.checkCanAddTo(userId, areaId, db);
      const project = await db.project.create({
        data: {
          userId,
          name,
          description,
          status,
          dueDate: toDueDate(dueDate),
          areaId,
        },
        select,
      });
      await this.events.record(db, userId, projectCreatedEvent(project));
      return toProject(project);
    });
  }

  /** Newest first unless sorted, and including archived projects by default. */
  async list(
    userId: string,
    timeZone: string,
    { view, areaId, status, due, sort, direction, ...paging }: ListProjects,
  ): Promise<ProjectList> {
    const filters = [
      Prisma.sql`p.user_id = ${userId}::uuid`,
      itemViewSql(Prisma.sql`p.archived_at`, view),
      ...(areaId ? [Prisma.sql`p.area_id = ${areaId}::uuid`] : []),
      ...(status ? [Prisma.sql`p.status = ${status}::"ProjectStatus"`] : []),
      ...(due ? [dueSql(due, today(timeZone))] : []),
    ];
    const order = [
      ...(sort ? [sortSql(sortColumns[sort], direction)] : []),
      Prisma.sql`p.created_at DESC`,
      Prisma.sql`p.id DESC`,
    ];
    const where = Prisma.join(filters, ' AND ');
    const projects = this.prisma.$queryRaw<ProjectRow[]>`
      SELECT
        p.id, p.name, p.description, p.status, p.due_date AS "dueDate",
        p.area_id AS "areaId",
        ${imagesSql(Prisma.sql`i.project_id`, Prisma.sql`p.id`)},
        p.archived_at AS "archivedAt", p.created_at AS "createdAt",
        p.updated_at AS "updatedAt"
      FROM projects p
      LEFT JOIN areas a ON a.id = p.area_id
      WHERE ${where}
      ORDER BY ${Prisma.join(order)}
      ${pageSql(paging)}`;
    const { items, total } = await findPage(paging, projects, async () =>
      toTotal(
        await this.prisma.$queryRaw`
        SELECT count(*)::int AS total FROM projects p WHERE ${where}`,
      ),
    );
    return { items: items.map(toProject), total };
  }

  /** Also returns archived projects. */
  async get(userId: string, id: string): Promise<Project> {
    const project = await this.prisma.project.findUnique({
      where: { id, userId },
      select,
    });
    if (!project) throw notFound();
    return toProject(project);
  }

  update(
    userId: string,
    id: string,
    { name, description, status, dueDate, areaId }: UpdateProject,
  ): Promise<Project> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      // A project already in an archived area may stay there.
      if (areaId && areaId !== before.areaId) {
        await this.areas.checkCanAddTo(userId, areaId, db);
      }
      const after = await db.project.update({
        where: { id, userId },
        data: {
          name,
          description,
          status,
          dueDate: toDueDate(dueDate),
          areaId,
        },
        select,
      });
      const event = projectUpdatedEvent(before, after);
      if (hasChanges(event)) await this.events.record(db, userId, event);
      return toProject(after);
    });
  }

  archive(userId: string, id: string): Promise<Project> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      // Archiving twice, such as on a retry, keeps the original time.
      if (before.archivedAt) return toProject(before);
      const after = await db.project.update({
        where: { id, userId },
        data: { archivedAt: new Date() },
        select,
      });
      await this.events.record(db, userId, projectArchivedEvent(after));
      return toProject(after);
    });
  }

  restore(userId: string, id: string): Promise<Project> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      if (!before.archivedAt) return toProject(before);
      const after = await db.project.update({
        where: { id, userId },
        data: { archivedAt: null },
        select,
      });
      await this.events.record(db, userId, projectRestoredEvent(before, after));
      return toProject(after);
    });
  }

  /** Makes simultaneous changes to the same project take turns, and returns it. */
  private async lock(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
  ): Promise<ProjectRow> {
    await lockItem(db, userId, 'project', id);
    const project = await db.project.findUnique({
      where: { id, userId },
      select,
    });
    if (!project) throw notFound();
    return project;
  }

  /**
   * Rejects a request that would put something in this project if it cannot. It
   * then cannot be archived until the transaction ends.
   */
  async checkCanAddTo(
    userId: string,
    id: string,
    db: Prisma.TransactionClient,
  ): Promise<void> {
    await holdItem(db, userId, 'project', id);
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

// Also used for another user's project, so as not to reveal that it exists.
const notFound = () => new NotFoundException('Project not found');
