import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { EventsService } from '../events/events.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FcmError, sendToFcm, type FcmSettings } from './fcm.js';
import {
  pushTurnedOffEvent,
  pushTurnedOnEvent,
  type PushOffReason,
} from './push-events.js';
import type { PushMessage } from './push-message.js';

/** What happened to a message, as how many of the user's phones. */
export interface PushResult {
  accepted: number;
  /** Their address no longer works, and has been forgotten. */
  unregistered: number;
  failed: number;
}

type Phone = { id: string; pushAddress: string };

/**
 * Sends messages to phones. A phone's push address is on its session, so that
 * signing out removes it. Never log, trace or record one.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly fcm: FcmSettings;

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    config: ConfigService<Env, true>,
  ) {
    this.fcm = {
      projectId: config.get('FIREBASE_PROJECT_ID', { infer: true }),
      endpoint: config.get('FCM_ENDPOINT', { infer: true }),
    };
  }

  /** The app sends its address each time it starts, so most change nothing. */
  saveAddress(
    userId: string,
    sessionId: string,
    pushAddress: string,
  ): Promise<void> {
    return this.prisma.$transaction(async (db) => {
      await this.clear(db, { pushAddress, id: { not: sessionId } }, 'moved');
      const { count } = await db.session.updateMany({
        where: { id: sessionId, pushAddress: null },
        data: { pushAddress },
      });
      if (count > 0) {
        await this.events.record(db, userId, pushTurnedOnEvent(sessionId));
        return;
      }
      await db.session.updateMany({
        where: { id: sessionId, pushAddress: { not: pushAddress } },
        data: { pushAddress },
      });
    });
  }

  removeAddress(sessionId: string): Promise<void> {
    return this.prisma.$transaction((db) =>
      this.clear(
        db,
        { id: sessionId, pushAddress: { not: null } },
        'turned_off',
      ),
    );
  }

  /** Sends to every phone where the user is signed in and wants messages. */
  async send(userId: string, message: PushMessage): Promise<PushResult> {
    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        pushAddress: { not: null },
        expiresAt: { gt: new Date() },
      },
      select: { id: true, pushAddress: true },
    });
    return this.sendTo(
      sessions.flatMap(({ id, pushAddress }) =>
        pushAddress ? [{ id, pushAddress }] : [],
      ),
      message,
    );
  }

  async sendTo(phones: Phone[], message: PushMessage): Promise<PushResult> {
    const result = { accepted: 0, unregistered: 0, failed: 0 };
    if (phones.length === 0) return result;
    const outcomes = await sendToFcm(
      this.fcm,
      phones.map(({ pushAddress }) => pushAddress),
      message,
    );
    for (const [index, phone] of phones.entries()) {
      const outcome = outcomes[index];
      if (outcome === 'accepted') {
        result.accepted += 1;
      } else if (outcome === 'unregistered') {
        result.unregistered += 1;
        // Only if the phone has not sent a new one since.
        await this.prisma.$transaction((db) =>
          this.clear(db, phone, 'unregistered'),
        );
      } else {
        result.failed += 1;
        if (outcome instanceof FcmError) this.logger.error(outcome.message);
      }
    }
    return result;
  }

  private async clear(
    db: Prisma.TransactionClient,
    where: Prisma.SessionWhereInput,
    reason: PushOffReason,
  ): Promise<void> {
    const cleared = await db.session.updateManyAndReturn({
      where,
      data: { pushAddress: null },
      select: { id: true, userId: true },
    });
    for (const { id, userId } of cleared) {
      await this.events.record(db, userId, pushTurnedOffEvent(id, reason));
    }
  }
}
