import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '../generated/prisma/client.js';

/** Stands for items without a project, area or due date, in filters. */
export const NONE = 'none';

export class FilterCount {
  @ApiProperty({
    description: `What the filter would be set to. It is ${NONE} for items without a value`,
  })
  value: string;

  @ApiProperty({ type: 'integer' })
  count: number;
}

/** How many items each choice of one filter would show. */
export class FilterCounts {
  @ApiProperty({
    type: 'integer',
    description:
      'How many there are without this filter. An item can have several values, or none of those listed, so this is not always the sum of the others',
  })
  total: number;

  @ApiProperty({
    type: [FilterCount],
    description: 'Any value that is missing has no items',
  })
  values: FilterCount[];
}

/**
 * Counts items by a column. `matches` is everything from FROM to WHERE, and must
 * leave out the filter that is being counted. It may repeat an item that has
 * several values, which is why `id` is needed.
 */
export async function countValues(
  db: Prisma.TransactionClient,
  column: Prisma.Sql,
  id: Prisma.Sql,
  matches: Prisma.Sql,
): Promise<FilterCounts> {
  const rows = await db.$queryRaw<
    { isTotal: boolean; value: string | null; count: number }[]
  >`
    SELECT
      grouping(${column}) = 1 AS "isTotal", ${column}::text AS value,
      count(DISTINCT ${id})::int AS count
    ${matches}
    GROUP BY GROUPING SETS ((${column}), ())`;
  return {
    total: rows.find(({ isTotal }) => isTotal)?.count ?? 0,
    values: rows
      .filter(({ isTotal }) => !isTotal)
      .map(({ value, count }) => ({ value: value ?? NONE, count })),
  };
}
