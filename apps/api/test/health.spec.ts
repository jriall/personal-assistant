import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import type { Env } from '../src/config/env.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('health', () => {
  let app: INestApplication<App>;

  async function start(databaseUrl?: string) {
    const builder = Test.createTestingModule({ imports: [AppModule] });
    if (databaseUrl) {
      const config = new ConfigService<Env, true>({
        DATABASE_URL: databaseUrl,
      });
      builder
        .overrideProvider(PrismaService)
        .useValue(new PrismaService(config));
    }
    const module = await builder.compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
    return request(app.getHttpServer());
  }

  afterEach(() => app.close());

  it('is live and ready when the database is reachable', async () => {
    const api = await start();
    await api.get('/health/live').expect(200, { status: 'ok' });
    await api.get('/health/ready').expect(200, { status: 'ok' });
  });

  it('is live but not ready when the database is unreachable', async () => {
    const api = await start('postgresql://nobody:hidden@127.0.0.1:1/none');
    await api.get('/health/live').expect(200, { status: 'ok' });
    const response = await api.get('/health/ready').expect(503);
    expect(response.body).toEqual({
      statusCode: 503,
      message: 'Database unavailable',
    });
  });
});
