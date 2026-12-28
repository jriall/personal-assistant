import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ItemType } from './item-fields.js';
import { findItem, toChanges, toState } from './item-state.js';
import { requestContext } from './request-context.js';

/** How an item was changed. What changed, such as its status, is in the data. */
type Change = 'updated' | 'archived' | 'restored' | 'deleted';

/**
 * Keeps a history of what happens, to look back on. Events are only ever added.
 * They are saved in the same transaction as the change, so that there is never
 * one without the other.
 */
@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Every change to an existing item goes through here. Simultaneous changes to
   * the same item take turns, so what `change` reads stays true until it is
   * done. It must use the transaction that it is given for everything. Nothing
   * is recorded if the item is still the same afterwards.
   */
  changeItem<T>(
    userId: string,
    itemType: ItemType,
    id: string,
    kind: Change,
    change: (db: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (db) => {
      await lockItem(db, userId, itemType, id);
      const before = await findItem(db, itemType, { id, userId });
      const result = await change(db);
      const after = await findItem(db, itemType, { id, userId });
      if (!before || !after) return result;
      const changes = toChanges(itemType, before, after);
      if (Object.keys(changes).length > 0) {
        const state = toState(itemType, after);
        await this.save(db, userId, itemType, id, kind, { changes, state });
      }
      return result;
    });
  }

  /** Call this in the transaction that creates the item. */
  async itemCreated(
    db: Prisma.TransactionClient,
    userId: string,
    itemType: ItemType,
    id: string,
  ): Promise<void> {
    const item = await findItem(db, itemType, { id, userId });
    if (!item) throw new Error(`The new ${itemType} was not found`);
    const state = toState(itemType, item);
    await this.save(db, userId, itemType, id, 'created', { state });
  }

  private async save(
    db: Prisma.TransactionClient,
    userId: string,
    itemType: ItemType,
    itemId: string,
    kind: Change | 'created',
    data: Prisma.InputJsonObject,
  ) {
    const name = `${itemType}.${kind}`;
    await db.event.create({
      data: { userId, ...requestContext(), name, itemType, itemId, data },
    });
  }
}
