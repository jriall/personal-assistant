import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config/env.js';
import { plantSchema, type Plant } from './planta-tasks.js';

const PLANTA = 'https://public.planta-api.com';
/** More than anyone has, at 50 plants a page. Stops a cursor that never ends. */
const PAGES_MAX = 20;

const tokensSchema = z.object({
  data: z.object({
    accessToken: z.string().min(1),
    refreshToken: z.string().min(1),
  }),
});
export type PlantaTokens = z.infer<typeof tokensSchema>['data'];

const plantsSchema = z.object({
  data: z.array(plantSchema),
  pagination: z.object({ nextPage: z.string().nullish() }),
});

const refusalSchema = z.object({ errorType: z.string() });

/** Planta did not give a usable answer. Its message is safe to log. */
export class PlantaError extends Error {
  constructor(
    problem: string,
    /** It does not accept our sign-in, so trying again will not help. */
    readonly isRejection = false,
  ) {
    super(`Planta ${problem}`);
  }
}

/**
 * The only thing that talks to Planta. Its requests and answers hold codes,
 * tokens and the names of plants, so no error of theirs may leave here.
 */
@Injectable()
export class PlantaApi {
  private readonly endpoint: string;

  constructor(config: ConfigService<Env, true>) {
    this.endpoint = config.get('PLANTA_ENDPOINT', { infer: true }) || PLANTA;
  }

  /** Exchanges a code from Planta's website, which works once. */
  authorize(code: string, signal: AbortSignal): Promise<PlantaTokens> {
    return this.getTokens('/v1/auth/authorize', { code }, signal);
  }

  /** The refresh token that comes back replaces the one that is sent. */
  refresh(refreshToken: string, signal: AbortSignal): Promise<PlantaTokens> {
    return this.getTokens('/v1/auth/refreshToken', { refreshToken }, signal);
  }

  async listPlants(accessToken: string, signal: AbortSignal): Promise<Plant[]> {
    const plants: Plant[] = [];
    let cursor: string | null | undefined;
    for (let page = 0; page < PAGES_MAX; page++) {
      const url = new URL('/v1/addedPlants', this.endpoint);
      if (cursor) url.searchParams.set('cursor', cursor);
      const { data, pagination } = await this.request(
        url,
        { headers: { authorization: `Bearer ${accessToken}` }, signal },
        plantsSchema,
      );
      plants.push(...data);
      cursor = pagination.nextPage;
      if (!cursor) return plants;
    }
    throw new PlantaError('has too many pages of plants');
  }

  private async getTokens(
    path: string,
    body: object,
    signal: AbortSignal,
  ): Promise<PlantaTokens> {
    const { data } = await this.request(
      new URL(path, this.endpoint),
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal,
      },
      tokensSchema,
      // The request always has the right form, so only the code or token in it
      // can be wrong.
      [400, 401],
    );
    return data;
  }

  private async request<Answer>(
    url: URL,
    init: RequestInit,
    schema: z.ZodType<Answer>,
    rejections = [401],
  ): Promise<Answer> {
    let response: Response;
    let answer: unknown;
    try {
      // A redirect could send a token somewhere else.
      response = await fetch(url, { ...init, redirect: 'error' });
      answer = await response.json().catch((error: unknown) => {
        // What is wrong with a failed answer does not matter.
        if (response.ok) throw error;
      });
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      throw new PlantaError(
        isTimeout ? 'took too long' : 'could not be reached or read',
      );
    }
    if (!response.ok) {
      const { errorType } = refusalSchema.safeParse(answer).data ?? {};
      throw new PlantaError(
        `answered with status ${response.status}`,
        rejections.includes(response.status) ||
          errorType === 'unauthorized' ||
          errorType === 'not_premium',
      );
    }
    const parsed = schema.safeParse(answer);
    if (!parsed.success) {
      throw new PlantaError('answered in a form that is not known');
    }
    return parsed.data;
  }
}
