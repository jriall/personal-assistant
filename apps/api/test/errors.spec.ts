import {
  Body,
  Controller,
  Get,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Public } from '../src/auth/public.decorator.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

class Inner {
  @IsString()
  name: string;
}

class Input {
  @IsNotEmpty()
  title: string;

  @ValidateNested()
  @Type(() => Inner)
  inner: Inner;
}

@Public()
@Controller('probe')
class ProbeController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  create(@Body() input: Input) {
    return input;
  }

  @Get('crash')
  crash() {
    throw new Error('internal detail');
  }

  @Get('faulty-query')
  async faultyQuery() {
    // The types would normally prevent this.
    await this.prisma.task.create({
      data: { title: 'Private title', unknown: true } as never,
    });
  }
}

describe('error responses', () => {
  let app: INestApplication<App>;
  const logged: unknown[] = [];
  const log = (...message: unknown[]) => void logged.push(...message);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    }).compile();
    app = module.createNestApplication({
      logger: { log: () => undefined, warn: log, error: log },
    });
    await app.init();
  });

  afterAll(() => app.close());

  const api = () => request(app.getHttpServer());

  it('accepts valid input', () =>
    api()
      .post('/probe')
      .send({ title: 'a', inner: { name: 'b' } })
      .expect(201, { title: 'a', inner: { name: 'b' } }));

  it('lists each invalid field, including nested ones', () =>
    api()
      .post('/probe')
      .send({ title: '', inner: { name: 1 } })
      .expect(400, {
        statusCode: 400,
        message: 'Validation failed',
        fields: [
          { field: 'title', messages: ['title should not be empty'] },
          { field: 'inner.name', messages: ['name must be a string'] },
        ],
      }));

  it('rejects unknown fields', () =>
    api()
      .post('/probe')
      .send({ title: 'a', inner: { name: 'b' }, extra: true })
      .expect(400, {
        statusCode: 400,
        message: 'Validation failed',
        fields: [
          { field: 'extra', messages: ['property extra should not exist'] },
        ],
      }));

  it('reports malformed JSON as a client error', () =>
    api()
      .post('/probe')
      .type('json')
      .send('{')
      .expect(400)
      .expect(({ body }) => {
        expect(body).toMatchObject({ statusCode: 400 });
      }));

  it('reports an oversized body as a client error', () =>
    api()
      .post('/probe')
      .send({ title: 'a'.repeat(200_000) })
      .expect(413));

  it('uses the same format for unknown routes', () =>
    api()
      .get('/missing')
      .expect(404, { statusCode: 404, message: 'Cannot GET /missing' }));

  it('hides the details of unexpected errors', () =>
    api()
      .get('/probe/crash')
      .expect(500, { statusCode: 500, message: 'Internal server error' }));

  it('logs unexpected errors', async () => {
    logged.length = 0;
    await api().get('/probe/crash').expect(500);
    expect(logged.join('\n')).toContain('internal detail');
  });

  it('keeps what the user wrote out of the log', async () => {
    logged.length = 0;
    await api()
      .get('/probe/faulty-query')
      .expect(500, { statusCode: 500, message: 'Internal server error' });
    const log = logged.join('\n');
    expect(log).toContain('PrismaClientValidationError');
    // Still says where it happened.
    expect(log).toContain('ProbeController.faultyQuery');
    expect(log).not.toContain('Private title');
  });
});
