import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as Sentry from '@sentry/node';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { Public } from '../src/auth/public.decorator.js';
import { startErrorReports } from '../src/errors/error-reports.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const SECRET = 'Private title';

@Public()
@Controller('probe')
class ProbeController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('mistake')
  mistake() {
    console.log(SECRET);
    throw new TypeError('x is not iterable', { cause: new Error(SECRET) });
  }

  @Get('faulty-query')
  async faultyQuery() {
    // The types would normally prevent this.
    await this.prisma.task.create({
      data: { title: SECRET, unknown: true } as never,
    });
  }
}

// Uses Sentry's real library, because what it collects can change.
describe('error reports', () => {
  const reports: string[] = [];
  const sentry = createServer((incoming, response) => {
    let body = '';
    incoming.on('data', (chunk) => (body += String(chunk)));
    incoming.on('end', () => {
      reports.push(body);
      response.end('{}');
    });
  });
  let app: INestApplication<App>;

  beforeAll(async () => {
    await new Promise<void>((resolve) =>
      sentry.listen(0, '127.0.0.1', resolve),
    );
    const { port } = sentry.address() as AddressInfo;
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
    startErrorReports(`http://key@127.0.0.1:${port}/42`, 'release-1');
  });

  beforeEach(() => {
    reports.length = 0;
  });

  afterAll(async () => {
    await Sentry.close();
    sentry.close();
    await app.close();
  });

  const get = (path: string) => request(app.getHttpServer()).get(path);

  it('have been sent by the time the API replies', async () => {
    await get(`/probe/mistake?search=${encodeURI(SECRET)}`)
      .set('Cookie', 'session=token')
      .expect(500, { statusCode: 500, message: 'Internal server error' });
    expect(reports).toHaveLength(1);
    expect(reports[0]).toContain('x is not iterable');
    expect(reports[0]).toContain('ProbeController.mistake');
    expect(reports[0]).toContain('release-1');
  });

  it('leave out what the user wrote', async () => {
    await get(`/probe/mistake?search=${encodeURI(SECRET)}`)
      .set('Cookie', 'session=token')
      .expect(500);
    await get('/probe/faulty-query').expect(500);
    expect(reports).toHaveLength(2);
    expect(reports[1]).toContain('PrismaClientValidationError');
    const sent = decodeURI(reports.join('\n'));
    expect(sent).not.toContain(SECRET);
    expect(sent).not.toContain('session=');
  });

  it('are not sent for requests that were refused', async () => {
    await get('/missing').expect(404);
    await get('/tasks').expect(401);
    expect(reports).toEqual([]);
  });
});
