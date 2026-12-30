import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * How long PostgreSQL lets one query run, including any wait for a lock. It is
 * well under the 30 seconds that Cloud Run gives a request. Prisma's own limit
 * of 5 seconds for a transaction does not stop a query that is running.
 */
const QUERY_LIMIT = '10s';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService<Env, true>) {
    super({
      adapter: new PrismaPg({
        connectionString: config.get('DATABASE_URL', { infer: true }),
        // Fail quickly instead of hanging when the database is unreachable.
        connectionTimeoutMillis: 3000,
        // Runs before a new connection is used, which is closed if this fails.
        // Not the `statement_timeout` option, because that is sent in a way
        // that Neon has been reported to ignore without an error. Not in
        // DATABASE_URL either, because migrations and backups share that.
        onConnect: (client) =>
          client.query(`SET statement_timeout = '${QUERY_LIMIT}'`),
      }),
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
