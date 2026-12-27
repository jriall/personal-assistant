import { Injectable } from '@nestjs/common';
import { AreasService } from '../areas/areas.service.js';
import { ValidationException } from '../errors/validation.js';
import type { Prisma } from '../generated/prisma/client.js';
import { ProjectsService } from './projects.service.js';

/** The project a task or note is in, and its own area if it has no project. */
type Place = { projectId: string | null; areaId: string | null };

/** Decides where tasks and notes can go, which works the same for both. */
@Injectable()
export class PlaceService {
  constructor(
    private readonly projects: ProjectsService,
    private readonly areas: AreasService,
  ) {}

  /** Returns the project and area to save, or throws if they are not allowed. */
  async change(
    db: Prisma.TransactionClient,
    userId: string,
    item: 'task' | 'note',
    current: Place,
    { projectId = current.projectId, areaId }: Partial<Place>,
  ) {
    if (projectId && areaId) {
      const message = `A ${item} in a project takes the project's area`;
      throw new ValidationException([{ field: 'areaId', messages: [message] }]);
    }
    // Something already in an archived project or area may stay there.
    if (projectId && projectId !== current.projectId) {
      await this.projects.checkCanAddTo(userId, projectId, db);
    }
    if (areaId && areaId !== current.areaId) {
      await this.areas.checkCanAddTo(userId, areaId, db);
    }
    return { projectId, areaId: projectId ? null : areaId };
  }
}
