import { z } from 'zod';

export const LIMIT_MAX = 50;

/** Which page of a list Claude wants, for every tool that lists items. */
export const pageInput = {
  limit: z.int().min(1).max(LIMIT_MAX).default(LIMIT_MAX),
  offset: z
    .int()
    .min(0)
    .max(1_000_000)
    .default(0)
    .describe('How many to skip, to get the next page'),
};
