import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import type { BaseEvent } from './event.js';
import { requestContext } from './request-context.js';

/** Keeps a history of what happens, to look back on. Only ever adds to it. */
@Injectable()
export class EventsService {
  /**
   * Pass the transaction that makes the change, so that neither is saved
   * without the other. Does nothing if the event says that nothing changed.
   */
  async record(
    db: Prisma.TransactionClient,
    userId: string,
    { name, itemType, itemId, data }: BaseEvent,
  ): Promise<void> {
    if ('changes' in data && Object.keys(data.changes as object).length === 0) {
      return;
    }
    await db.event.create({
      data: {
        ...requestContext(),
        userId,
        name,
        itemType,
        itemId,
        data: data as Prisma.InputJsonObject,
      },
    });
  }
}
