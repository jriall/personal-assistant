import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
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

export const itemViewSql = (archivedAt: Prisma.Sql, view?: ItemView) => {
  if (!view) return Prisma.sql`TRUE`;
  return view === 'active'
    ? Prisma.sql`${archivedAt} IS NULL`
    : Prisma.sql`${archivedAt} IS NOT NULL`;
};
