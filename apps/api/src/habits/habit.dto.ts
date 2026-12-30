import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { HabitPeriod } from '../generated/prisma/enums.js';
import { ItemView, OptionalEnum } from '../validation/list.js';
import { Page } from '../validation/paging.js';
import { IsOmittable, RequiredText, Text } from '../validation/text.js';

const NAME_MAX = 200;
const REASON_MAX = 500;
const UNIT_MAX = 30;
export const AMOUNT_MAX = 1_000_000;

const amount = {
  type: 'number',
  minimum: 0.01,
  maximum: AMOUNT_MAX,
  description: 'With at most 2 decimal places. A whole number without a unit',
} as const;

/** The database keeps 2 decimal places. */
export const IsAmount = (minimum: number) =>
  applyDecorators(
    IsNumber({ maxDecimalPlaces: 2 }),
    Min(minimum),
    Max(AMOUNT_MAX),
  );

const reason = {
  type: String,
  nullable: true,
  maxLength: REASON_MAX,
  description: 'Why it matters to the user',
} as const;

const step = {
  ...amount,
  description: 'How much each press adds. Always 1 without a unit',
} as const;

const period = { enum: HabitPeriod, enumName: 'HabitPeriod' } as const;

export class CreateHabit {
  @ApiProperty({
    format: 'uuid',
    description:
      'Chosen by the client. Sending it again returns the one already created',
  })
  @IsUUID()
  id: string;

  @ApiProperty({ minLength: 1, maxLength: NAME_MAX })
  @RequiredText(NAME_MAX)
  name: string;

  @ApiPropertyOptional(reason)
  @IsOptional()
  @Text(REASON_MAX)
  reason?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    minLength: 1,
    maxLength: UNIT_MAX,
    description:
      'What an amount is in, such as litres. Without it, the habit counts how many times it was done',
  })
  @IsOptional()
  @RequiredText(UNIT_MAX)
  unit?: string | null;

  @ApiPropertyOptional({ ...step, default: 1 })
  @IsOmittable()
  @IsAmount(0.01)
  step?: number;

  @ApiProperty(amount)
  @IsAmount(0.01)
  targetAmount: number;

  @ApiProperty(period)
  @IsEnum(HabitPeriod)
  targetPeriod: HabitPeriod;
}

/** Omitted fields are left unchanged. */
export class UpdateHabit {
  @ApiPropertyOptional({ minLength: 1, maxLength: NAME_MAX })
  @IsOmittable()
  @RequiredText(NAME_MAX)
  name?: string;

  @ApiPropertyOptional(reason)
  @IsOptional()
  @Text(REASON_MAX)
  reason?: string | null;

  @ApiPropertyOptional({
    type: String,
    minLength: 1,
    maxLength: UNIT_MAX,
    description:
      'Only for a habit that already has one, because what was recorded would lose its meaning',
  })
  @IsOmittable()
  @RequiredText(UNIT_MAX)
  unit?: string;

  @ApiPropertyOptional(step)
  @IsOmittable()
  @IsAmount(0.01)
  step?: number;

  @ApiPropertyOptional({
    ...amount,
    description: 'Applies from the start of the current period',
  })
  @IsOmittable()
  @IsAmount(0.01)
  targetAmount?: number;

  @ApiPropertyOptional({
    ...period,
    description: 'Applies from today, and starts a new streak',
  })
  @IsOmittable()
  @IsEnum(HabitPeriod)
  targetPeriod?: HabitPeriod;
}

export class ListHabits {
  @OptionalEnum(
    ItemView,
    'ItemView',
    'Active includes paused ones. Both active and archived unless given',
  )
  view?: ItemView;
}

export class Habit {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty(reason)
  reason: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'What an amount is in. Null if the habit counts how many times it was done',
  })
  unit: string | null;

  @ApiProperty(step)
  step: number;

  @ApiProperty(amount)
  targetAmount: number;

  @ApiProperty(period)
  targetPeriod: HabitPeriod;

  @ApiProperty({
    type: String,
    format: 'date',
    description: 'The first day that it can have anything recorded on',
  })
  startedOn: string;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The first day of the current pause. Null unless it is paused',
  })
  pausedOn: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null while the habit is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class HabitList extends Page {
  @ApiProperty({ type: [Habit] })
  items: Habit[];
}
