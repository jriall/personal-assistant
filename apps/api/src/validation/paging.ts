import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { Prisma } from '../generated/prisma/client.js';
import { IsOmittable } from './text.js';

const LIMIT_MAX = 100;
const OFFSET_MAX = 1_000_000;

/** The query parameters of a list that choose which part of it to return. */
export class Paging {
  // Not limited by default, because older Android apps expect every item, and
  // every client needs all projects and areas to show their names.
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: LIMIT_MAX,
    description: 'The most items to return. Without it, all are returned',
  })
  @IsOmittable()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(LIMIT_MAX)
  limit?: number;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 0,
    maximum: OFFSET_MAX,
    default: 0,
    description: 'How many items to skip',
  })
  @IsOmittable()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(OFFSET_MAX)
  offset?: number;
}

/** What every response with a list has, besides the items. */
export class Page {
  @ApiProperty({
    type: 'integer',
    description: 'How many items match, including any that were not returned',
  })
  total: number;
}

/** Goes after ORDER BY, which must end with the ID so that pages never overlap. */
export const pageSql = ({ limit, offset = 0 }: Paging) =>
  limit === undefined
    ? Prisma.sql`OFFSET ${offset}::int`
    : Prisma.sql`LIMIT ${limit}::int OFFSET ${offset}::int`;

/** Counts every match only if the items do not already show how many there are. */
export async function findPage<Item>(
  { limit = Infinity, offset = 0 }: Paging,
  find: Promise<Item[]>,
  count: () => Promise<number>,
): Promise<{ items: Item[]; total: number }> {
  const items = await find;
  const isEnd = items.length < limit && (items.length > 0 || offset === 0);
  return { items, total: isEnd ? offset + items.length : await count() };
}

/** Reads the result of `SELECT count(*)::int AS total`. */
export const toTotal = ([row]: { total: number }[]) => row?.total ?? 0;
