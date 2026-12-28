import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  Controller,
  Get,
  ServiceUnavailableException,
  UseFilters,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as Sentry from '@sentry/node';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AppModule } from '../src/app.module.js';
import { Public } from '../src/auth/public.decorator.js';
import { SignInRedirectFilter } from '../src/auth/sign-in-redirect.filter.js';
import { startErrorReports } from '../src/errors/error-reports.js';
import { OAuthAdapter } from '../src/oauth/oauth-adapter.js';
import { APP_FETCH } from '../src/oauth/oauth-provider.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { CLAUDE, fetchApp } from './claude.js';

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

  @Get('sign-in')
  @UseFilters(SignInRedirectFilter)
  signIn() {
    throw new TypeError(`Cannot create property 'x' on string '${SECRET}'`);
  }

  @Get('unavailable')
  unavailable() {
    throw new ServiceUnavailableException(SECRET, {
      cause: new RangeError('Invalid time value'),
    });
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
    })
      .overrideProvider(APP_FETCH)
      .useValue(fetchApp)
      .compile();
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
    expect(reports[0]).toContain('… is not iterable');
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

  it('include failures while Claude connects', async () => {
    const find = vi
      .spyOn(OAuthAdapter.prototype, 'find')
      .mockRejectedValue(new TypeError(`x is not iterable: ${SECRET}`));
    try {
      await request(app.getHttpServer())
        .post('/oauth/token')
        .type('form')
        .send({
          grant_type: 'authorization_code',
          client_id: CLAUDE.client_id,
          code: 'code',
          code_verifier: 'a'.repeat(43),
        })
        .expect(500);
    } finally {
      find.mockRestore();
    }
    expect(reports).toHaveLength(1);
    expect(reports[0]).toContain('… is not iterable');
    expect(reports[0]).not.toContain(SECRET);
  });

  it('include failures during sign-in, which only redirect the browser', async () => {
    await get('/probe/sign-in').expect(302);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toContain('ProbeController.signIn');
    expect(reports[0]).not.toContain(SECRET);
  });

  it('include the cause when something the API needs is unavailable', async () => {
    await get('/probe/unavailable').expect(503);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toContain('Invalid time value');
    expect(reports[0]).not.toContain(SECRET);
  });

  it('are not sent for requests that were refused', async () => {
    await get('/missing').expect(404);
    await get('/tasks').expect(401);
    expect(reports).toEqual([]);
  });
});
