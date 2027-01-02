import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { EventsService } from '../events/events.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PlantaApi, PlantaError, type PlantaTokens } from './planta-api.js';
import { plantaConnectedEvent, plantaRejectedEvent } from './planta-events.js';
import { countTasks } from './planta-tasks.js';
import type { PlantaConnection } from './planta.dto.js';

/**
 * For all the requests of one count, in milliseconds. The check that asks for it
 * is stopped after 30 seconds, and has other work to do.
 */
const TIMEOUT = 15_000;

@Injectable()
export class PlantaService {
  private readonly logger = new Logger(PlantaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly planta: PlantaApi,
  ) {}

  async find(userId: string): Promise<PlantaConnection> {
    const connection = await this.prisma.plantaConnection.findUnique({
      where: { userId },
      select: { rejectedAt: true },
    });
    if (!connection) return { status: 'not_connected' };
    return { status: connection.rejectedAt ? 'rejected' : 'connected' };
  }

  async connect(userId: string, code: string): Promise<PlantaConnection> {
    let tokens: PlantaTokens;
    try {
      tokens = await this.planta.authorize(code, AbortSignal.timeout(TIMEOUT));
    } catch (error) {
      if (!(error instanceof PlantaError)) throw error;
      this.logger.warn(error.message);
      throw error.isRejection
        ? new BadRequestException(
            'Planta did not accept this code. Each works once, for 15 minutes',
          )
        : new ServiceUnavailableException('Planta is not available');
    }
    // Another account could have other plants, so count them again.
    const connection = {
      refreshToken: tokens.refreshToken,
      connectedAt: new Date(),
      rejectedAt: null,
      countedOn: null,
      dueCount: 0,
      overdueCount: 0,
    };
    await this.prisma.$transaction(async (db) => {
      await db.plantaConnection.upsert({
        where: { userId },
        create: { userId, ...connection },
        update: connection,
      });
      await this.events.record(db, userId, plantaConnectedEvent());
    });
    return { status: 'connected' };
  }

  /**
   * Saves how many tasks there are today, if that is not known yet. Planta being
   * down is only logged, because the next check tries again and nothing else
   * should fail because of it.
   */
  async count(userId: string, today: string): Promise<void> {
    const connection = await this.prisma.plantaConnection.findUnique({
      where: { userId },
    });
    if (!connection || connection.rejectedAt) return;
    const { connectedAt, countedOn, refreshToken } = connection;
    if (countedOn?.toISOString().startsWith(today)) return;

    // Changes nothing if the user has connected again in the meantime.
    const where = { userId, connectedAt };
    const signal = AbortSignal.timeout(TIMEOUT);
    try {
      const tokens = await this.planta.refresh(refreshToken, signal);
      // Straight away, because the old one may stop working. If another check
      // used the old one too and was refused, this also undoes that.
      await this.prisma.plantaConnection.updateMany({
        where,
        data: { refreshToken: tokens.refreshToken, rejectedAt: null },
      });
      const plants = await this.planta.listPlants(tokens.accessToken, signal);
      const { due, overdue } = countTasks(plants, today);
      await this.prisma.plantaConnection.updateMany({
        where,
        data: {
          countedOn: new Date(today),
          dueCount: due,
          overdueCount: overdue,
        },
      });
    } catch (error) {
      if (!(error instanceof PlantaError)) throw error;
      this.logger.warn(error.message);
      if (error.isRejection) await this.reject(userId, connectedAt);
    }
  }

  private reject(userId: string, connectedAt: Date): Promise<void> {
    return this.prisma.$transaction(async (db) => {
      const { count } = await db.plantaConnection.updateMany({
        where: { userId, connectedAt, rejectedAt: null },
        data: { rejectedAt: new Date() },
      });
      if (count > 0) {
        await this.events.record(db, userId, plantaRejectedEvent());
      }
    });
  }
}
