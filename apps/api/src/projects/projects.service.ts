import { Injectable, NotFoundException } from '@nestjs/common';
import { AreasService } from '../areas/areas.service.js';
import { ValidationException } from '../errors/validation.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Project, CreateProject, UpdateProject } from './project.dto.js';

const select = {
  id: true,
  name: true,
  areaId: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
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
    { name, areaId }: CreateProject,
  ): Promise<Project> {
    if (areaId) await this.areas.checkCanAddTo(userId, areaId);
    return this.prisma.project.create({
      data: { userId, name, areaId },
      select,
    });
  }

  /** Newest first, including archived projects. */
  list(userId: string): Promise<Project[]> {
    return this.prisma.project.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select,
    });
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
    { name, areaId }: UpdateProject,
  ): Promise<Project> {
    const project = await this.get(userId, id);
    // A project already in an archived area may stay there.
    if (areaId && areaId !== project.areaId) {
      await this.areas.checkCanAddTo(userId, areaId);
    }
    return this.prisma.project.update({
      where: { id, userId },
      data: { name, areaId },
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
