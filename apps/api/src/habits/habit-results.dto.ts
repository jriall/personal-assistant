import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import { HabitPeriod } from '../generated/prisma/enums.js';
import { IsDateOnly } from '../validation/date.js';
import { IsOmittable } from '../validation/text.js';
import { AMOUNT_MAX, IsAmount } from './is-amount.js';

export const WEEKS_DEFAULT = 12;
const WEEKS_MAX = 52;

export const HabitResultState = {
  met: 'met',
  missed: 'missed',
  skipped: 'skipped',
  open: 'open',
} as const;
export type HabitResultState =
  (typeof HabitResultState)[keyof typeof HabitResultState];

const share = {
  type: 'number',
  minimum: 0,
  maximum: 1,
} as const;

export class HabitResult {
  @ApiProperty({ enum: HabitPeriod, enumName: 'HabitPeriod' })
  period: HabitPeriod;

  @ApiProperty({ type: String, format: 'date' })
  startsOn: string;

  @ApiProperty({ type: String, format: 'date' })
  endsOn: string;

  @ApiProperty({ type: 'number' })
  amount: number;

  @ApiProperty({ type: 'number', description: 'The one that applied then' })
  target: number;

  @ApiProperty({ ...share, description: 'How much of the target was met' })
  share: number;

  @ApiProperty({
    enum: HabitResultState,
    enumName: 'HabitResultState',
    description:
      'Open until it ends, unless the target is met. Skipped if only part of it could count, such as because of a pause',
  })
  state: HabitResultState;
}

export class HabitProgress {
  @ApiProperty({
    type: String,
    format: 'date',
    description: "Today, in the user's time zone",
  })
  date: string;

  @ApiProperty({ type: 'number', description: 'How much was done today' })
  todayAmount: number;

  @ApiProperty({
    type: 'number',
    description:
      "What pressing the habit's button should set today to. 0 if that undoes today",
  })
  nextAmount: number;

  @ApiProperty({ description: 'The day, week or month that is not over yet' })
  current: HabitResult;

  @ApiProperty({
    type: 'integer',
    description: 'How many days are left in it, including today',
  })
  daysLeft: number;

  @ApiProperty({
    description:
      'Whether the target can only be met by doing it today, for one done on several days',
  })
  isNeededToday: boolean;

  @ApiProperty({
    type: 'integer',
    description: 'How many targets were met in a row, up to now',
  })
  streak: number;

  @ApiProperty({
    type: 'integer',
    description: 'The longest streak since the period last changed',
  })
  bestStreak: number;

  @ApiProperty({
    ...share,
    nullable: true,
    description:
      'The average share of each target that was met over 12 weeks. Null if nothing counts yet',
  })
  consistency: number | null;

  @ApiProperty({ type: 'number', description: 'How much was done in total' })
  total: number;
}

export class HabitDayParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id: string;

  @ApiProperty({ type: String, format: 'date' })
  @IsDateOnly()
  date: string;
}

export class SetHabitDay {
  @ApiProperty({
    type: 'number',
    minimum: 0,
    maximum: AMOUNT_MAX,
    description:
      'The total for the day, replacing what it was, with at most 2 decimal places. A whole number without a unit',
  })
  @IsAmount(0)
  amount: number;
}

export class HabitDaysRange {
  @ApiProperty({ type: String, format: 'date' })
  @IsDateOnly()
  from: string;

  @ApiProperty({
    type: String,
    format: 'date',
    description: 'At most 92 days from the first, including both',
  })
  @IsDateOnly()
  to: string;
}

export class HabitDay {
  @ApiProperty({ type: String, format: 'date' })
  date: string;

  @ApiProperty({ type: 'number' })
  amount: number;

  @ApiProperty({
    ...share,
    description:
      'How much of a daily target was met. For other habits, 1 if anything was done',
  })
  share: number;

  @ApiProperty({
    type: 'number',
    description: 'What pressing the day should set it to. 0 if that undoes it',
  })
  nextAmount: number;

  @ApiProperty()
  isPaused: boolean;

  @ApiProperty({
    description: 'False before the habit started and in the future',
  })
  canRecord: boolean;
}

export class HabitDays {
  @ApiProperty({ format: 'uuid' })
  habitId: string;

  @ApiProperty({ type: [HabitDay], description: 'Every one in the range' })
  days: HabitDay[];

  @ApiProperty({
    type: [HabitResult],
    description:
      'The days, weeks or months that are at least partly in the range, the earliest first',
  })
  results: HabitResult[];
}

export class HabitDaysList {
  @ApiProperty({ type: [HabitDays] })
  items: HabitDays[];
}

export class HabitHistory {
  @ApiProperty({
    type: [HabitResult],
    description:
      'The last 28 days, 12 weeks or 12 months, the earliest first. Fewer if the period changed or the habit started since',
  })
  results: HabitResult[];
}

export class HabitsHistoryQuery {
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: WEEKS_MAX,
    default: WEEKS_DEFAULT,
  })
  @IsOmittable()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(WEEKS_MAX)
  weeks?: number;
}

export class HabitWeek {
  @ApiProperty({ type: String, format: 'date' })
  startsOn: string;

  @ApiProperty({ ...share, nullable: true })
  consistency: number | null;
}

export class HabitSpan {
  @ApiProperty({ type: String, format: 'date' })
  startsOn: string;

  @ApiProperty({ type: String, format: 'date' })
  endsOn: string;

  @ApiProperty({
    ...share,
    nullable: true,
    description:
      'How much of its targets was met, so far if it is not over. Null if nothing counts',
  })
  share: number | null;

  @ApiProperty({ description: 'Whether it is not over' })
  isCurrent: boolean;

  @ApiProperty()
  isPaused: boolean;
}

export class HabitConsistency {
  @ApiProperty({ format: 'uuid' })
  habitId: string;

  @ApiProperty({ ...share, nullable: true })
  consistency: number | null;

  @ApiProperty({
    type: [HabitSpan],
    description: 'Each week, or each month for a monthly habit',
  })
  spans: HabitSpan[];
}

export class HabitsHistory {
  @ApiProperty({
    ...share,
    nullable: true,
    description: 'The average of the habits. Null if nothing counts',
  })
  consistency: number | null;

  @ApiProperty({
    ...share,
    nullable: true,
    description: 'The same for as many weeks before',
  })
  previousConsistency: number | null;

  @ApiProperty({
    type: [HabitWeek],
    description:
      'The average of daily and weekly habits in each week that is over, the earliest first',
  })
  weeks: HabitWeek[];

  @ApiProperty({ type: [HabitConsistency] })
  habits: HabitConsistency[];
}
