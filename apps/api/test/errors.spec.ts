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
  @Post()
  create(@Body() input: Input) {
    return input;
  }

  @Get('crash')
  crash() {
    throw new Error('internal detail');
  }
}

describe('error responses', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    }).compile();
    app = module.createNestApplication({ logger: false });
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
});
