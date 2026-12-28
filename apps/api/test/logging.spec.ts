import { Controller, Get, Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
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
import { CloudLogger } from '../src/logging/cloud-logger.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const SECRET = 'Private title';
const TRACE = 'a'.repeat(32);
const OTHER_TRACE = 'b'.repeat(32);

@Public()
@Controller('probe')
class ProbeController {
  private readonly logger = new Logger(ProbeController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get('warning')
  async warning() {
    // The trace must survive waiting for the database.
    await this.prisma.$queryRaw`SELECT 1`;
    this.logger.warn('Careful');
  }

  @Get('mistake')
  mistake() {
    throw new TypeError('x is not iterable');
  }

  @Get('faulty-query')
  async faultyQuery() {
    try {
      // The types would normally prevent this.
      await this.prisma.task.create({
        data: { title: SECRET, unknown: true } as never,
      });
    } catch (error) {
      // Not described first, which is easy to forget.
      this.logger.error('Query failed', error);
      this.logger.error(error);
    }
  }
}

describe('logs for Google Cloud', () => {
  let app: INestApplication<App>;
  const lines: string[] = [];

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    }).compile();
    for (const stream of [process.stdout, process.stderr]) {
      vi.spyOn(stream, 'write').mockImplementation((text) => {
        lines.push(String(text));
        return true;
      });
    }
    app = module.createNestApplication({
      logger: new CloudLogger('my-project'),
    });
    await app.init();
  });

  beforeEach(() => {
    lines.length = 0;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
    Logger.overrideLogger(false);
  });

  const get = (path: string, trace?: string) => {
    const sent = request(app.getHttpServer()).get(path);
    return trace ? sent.set('X-Cloud-Trace-Context', trace) : sent;
  };
  const entries = () =>
    lines.map((line) => JSON.parse(line) as Record<string, unknown>);

  it('are one line of JSON, with the level and the request', async () => {
    await get('/probe/warning', `${TRACE}/123;o=1`).expect(200);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^[^\n]+\n$/);
    expect(entries()).toEqual([
      {
        severity: 'WARNING',
        message: 'Careful',
        context: 'ProbeController',
        'logging.googleapis.com/trace': `projects/my-project/traces/${TRACE}`,
      },
    ]);
  });

  it('keep requests at the same time apart', async () => {
    await Promise.all([
      get('/probe/warning', TRACE),
      get('/probe/warning', OTHER_TRACE),
    ]);
    expect(
      entries()
        .map((entry) => entry['logging.googleapis.com/trace'])
        .sort(),
    ).toEqual([
      `projects/my-project/traces/${TRACE}`,
      `projects/my-project/traces/${OTHER_TRACE}`,
    ]);
  });

  it('include unexpected errors, with where they happened', async () => {
    await get('/probe/mistake', TRACE).expect(500);
    expect(entries()).toEqual([
      expect.objectContaining({
        severity: 'ERROR',
        message: expect.stringMatching(
          /^TypeError: x is not iterable\n[^]*ProbeController\.mistake/,
        ) as string,
        'logging.googleapis.com/trace': `projects/my-project/traces/${TRACE}`,
      }),
    ]);
  });

  it('leave out what the user wrote, even from an error logged as it is', async () => {
    await get('/probe/faulty-query').expect(200);
    expect(entries()).toHaveLength(2);
    expect(lines.join()).toContain('PrismaClientValidationError');
    expect(lines.join()).not.toContain(SECRET);
  });

  it.each([undefined, 'not-a-trace', `${TRACE}a`])(
    'have no trace when the header is %s',
    async (header) => {
      await get('/probe/warning', header).expect(200);
      expect(entries()).toHaveLength(1);
      expect(entries()[0]).not.toHaveProperty(['logging.googleapis.com/trace']);
    },
  );
});
