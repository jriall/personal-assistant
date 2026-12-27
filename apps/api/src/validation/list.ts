import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum } from 'class-validator';
import { Prisma } from '../generated/prisma/client.js';
import { IsOmittable } from './text.js';

export const SortDirection = { asc: 'asc', desc: 'desc' } as const;
export type SortDirection = (typeof SortDirection)[keyof typeof SortDirection];

/** Which projects or areas a list shows. */
export const ItemView = { active: 'active', archived: 'archived' } as const;
export type ItemView = (typeof ItemView)[keyof typeof ItemView];

/** An optional query parameter that must be one of a set of values. */
export const OptionalEnum = (
  values: Record<string, string>,
  enumName: string,
  description?: string,
) =>
  applyDecorators(
    ApiPropertyOptional({ enum: values, enumName, description }),
    IsOmittable(),
    IsEnum(values),
  );

/** An optional query parameter that can be repeated, to match any of its values. */
export const OptionalEnums = (
  values: Record<string, string>,
  enumName: string,
  description: string,
) =>
  applyDecorators(
    ApiPropertyOptional({ enum: values, enumName, isArray: true, description }),
    // One that is given only once arrives as plain text.
    Transform(({ value }: { value: unknown }) =>
      value === undefined || Array.isArray(value) ? value : [value],
    ),
    IsOmittable(),
    IsEnum(values, { each: true }),
  );

export const SortDirectionParam = () =>
  OptionalEnum(
    SortDirection,
    'SortDirection',
    'Ascending unless given. Empty values come last in both directions',
  );

/** Prisma's own sorting cannot put a missing project or area last. */
export const sortSql = (value: Prisma.Sql, direction: SortDirection = 'asc') =>
  direction === 'asc'
    ? Prisma.sql`${value} ASC NULLS LAST`
    : Prisma.sql`${value} DESC NULLS LAST`;

/** Whether an enum column has any of these values. There must be at least one. */
export const anyOfSql = (
  column: Prisma.Sql,
  type: Prisma.Sql,
  values: string[],
) =>
  Prisma.sql`${column} IN (${Prisma.join(
    values.map((value) => Prisma.sql`${value}::${type}`),
  )})`;

export const itemViewSql = (archivedAt: Prisma.Sql, view?: ItemView) => {
  if (!view) return Prisma.sql`TRUE`;
  return view === 'active'
    ? Prisma.sql`${archivedAt} IS NULL`
    : Prisma.sql`${archivedAt} IS NOT NULL`;
};
