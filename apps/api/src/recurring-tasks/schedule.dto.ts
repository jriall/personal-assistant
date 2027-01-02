import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, Max, Min } from 'class-validator';
import type { RecurringTask } from '../generated/prisma/client.js';
import { RepeatFrom, RepeatUnit } from '../generated/prisma/enums.js';
import { fromDatabaseDate } from '../dates/database-date.js';
import { IsDateOnly } from '../validation/date.js';

export const REPEAT_MAX = 365;

/** How often a recurring task repeats. */
export class Schedule {
  @ApiProperty({
    enum: RepeatFrom,
    enumName: 'RepeatFrom',
    description:
      'Whether it follows the calendar, or counts from the day the last one was finished',
  })
  @IsEnum(RepeatFrom)
  repeatFrom: RepeatFrom;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: REPEAT_MAX,
    description: 'Such as 3 for every 3 months',
  })
  @IsInt()
  @Min(1)
  @Max(REPEAT_MAX)
  every: number;

  @ApiProperty({ enum: RepeatUnit, enumName: 'RepeatUnit' })
  @IsEnum(RepeatUnit)
  unit: RepeatUnit;

  @ApiProperty({
    type: String,
    format: 'date',
    description: 'The date that the pattern counts from',
  })
  @IsDateOnly()
  startsOn: string;
}

export const toSchedule = (
  row: Pick<
    RecurringTask,
    'repeatFrom' | 'repeatEvery' | 'repeatUnit' | 'startsOn'
  >,
): Schedule => ({
  repeatFrom: row.repeatFrom,
  every: row.repeatEvery,
  unit: row.repeatUnit,
  startsOn: fromDatabaseDate(row.startsOn),
});
