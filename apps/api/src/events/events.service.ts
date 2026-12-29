import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import type { BaseEvent } from './event.js';
import { requestContext } from '../request-context/request-context.js';

/** Keeps a history of what happens, to look back on. Only ever adds to it. */
@Injectable()
export class EventsService {
  /**
   * Pass the transaction that makes the change, so that neither is saved
   * without the other. Reading changes nothing, so it needs no transaction.
   */
  async record(
    db: Prisma.TransactionClient,
    userId: string,
    { name, item, data }: BaseEvent,
  ): Promise<void> {
    await db.event.create({
      data: {
        ...requestContext(),
        userId,
        name,
        itemType: item?.type,
        itemId: item?.id,
        data: data as Prisma.InputJsonObject,
      },
    });
  }
}
