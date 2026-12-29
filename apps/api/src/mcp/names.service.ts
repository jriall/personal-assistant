import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** Names of projects and areas by their IDs. */
export type Names = ReadonlyMap<string, string>;

export const nameOf = (names: Names, id: string | null) =>
  id === null ? null : (names.get(id) ?? null);

type Placed = { projectId?: string | null; areaId: string | null };

/** Finds names to show Claude, because items only hold IDs. */
@Injectable()
export class NamesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Finds the names of the projects and areas that the items are in. */
  async find(userId: string, items: Placed[]): Promise<Names> {
    const idsOf = (key: keyof Placed) => [
      ...new Set(items.flatMap((item) => item[key] ?? [])),
    ];
    const select = { id: true, name: true };
    const [projects, areas] = await Promise.all([
      this.prisma.project.findMany({
        where: { userId, id: { in: idsOf('projectId') } },
        select,
      }),
      this.prisma.area.findMany({
        where: { userId, id: { in: idsOf('areaId') } },
        select,
      }),
    ]);
    return new Map(
      [...projects, ...areas].map(({ id, name }) => [id, name] as const),
    );
  }
}
