import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateTask, Task, UpdateTask } from './task.dto.js';

const select = {
  id: true,
  title: true,
  description: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
};

/** Every method is limited to one user's tasks. */
@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, { title, description }: CreateTask): Promise<Task> {
    return this.prisma.task.create({
      data: { userId, title, description },
      select,
    });
  }

  /** Newest first, including archived tasks. */
  list(userId: string): Promise<Task[]> {
    return this.prisma.task.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select,
    });
  }

  async update(
    userId: string,
    id: string,
    { title, description }: UpdateTask,
  ): Promise<Task> {
    const [task] = await this.prisma.task.updateManyAndReturn({
      where: { id, userId },
      data: { title, description },
      select,
    });
    if (!task) throw notFound();
    return task;
  }

  async archive(userId: string, id: string): Promise<Task> {
    // Archiving twice, such as on a retry, keeps the original time.
    await this.prisma.task.updateMany({
      where: { id, userId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    const task = await this.prisma.task.findUnique({
      where: { id, userId },
      select,
    });
    if (!task) throw notFound();
    return task;
  }
}

// Also used for another user's task, so as not to reveal that it exists.
const notFound = () => new NotFoundException('Task not found');
