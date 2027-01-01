import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { EventsService } from '../events/events.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateTask } from '../tasks/task.dto.js';
import { AreaSuggester } from './area-suggester.js';
import type { SuggestArea } from './area-suggestion.dto.js';
import { areaSuggestionRequestedEvent } from './area-suggestion-events.js';

@Injectable()
export class AreaSuggestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly suggester: AreaSuggester,
  ) {}

  /** The ID of the area that suits a new task, or null if there is none to suggest. */
  async suggest(userId: string, input: SuggestArea): Promise<string | null> {
    if (!this.suggester.isOn) return null;
    // Not through AreasService, which also loads covers, images and attachments.
    const areas = await this.prisma.area.findMany({
      where: { userId, archivedAt: null },
      select: { id: true, name: true, description: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    if (areas.length === 0) return null;
    const reply = await this.suggester.suggest(input.title, areas);
    await this.events.record(
      this.prisma,
      userId,
      areaSuggestionRequestedEvent(input, areas.length, reply),
    );
    return reply.areaId;
  }

  /**
   * Fills in the area of a new task, for a client that has no form in which to
   * offer it. Changes nothing if it has a project or area, or if the area is null,
   * which is a decision to have none. The client must tell the user which area was
   * chosen, because nobody has agreed to it.
   */
  async fillIn(
    userId: string,
    input: CreateTask,
  ): Promise<{ input: CreateTask; wasSuggested: boolean }> {
    if (input.projectId || input.areaId !== undefined) {
      return { input, wasSuggested: false };
    }
    // Chosen first, so that the suggestion can be compared with later changes.
    const id = input.id ?? randomUUID();
    const areaId = await this.suggest(userId, {
      taskId: id,
      title: input.title,
    });
    return areaId
      ? { input: { ...input, id, areaId }, wasSuggested: true }
      : { input: { ...input, id }, wasSuggested: false };
  }
}
