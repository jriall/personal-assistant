import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import {
  ItemView,
  OptionalEnum,
  SortDirectionParam,
  type SortDirection,
} from '../validation/list.js';
import { Page, Paging } from '../validation/paging.js';
import { IsOmittable, RequiredText } from '../validation/text.js';

const NAME_MAX = 200;

const day = { type: 'integer', minimum: 1, maximum: 31 } as const;
const month = { type: 'integer', minimum: 1, maximum: 12 } as const;
// Catches a year that was only half typed. Nobody alive was born before it.
const year = {
  type: 'integer',
  minimum: 1900,
  maximum: 9999,
  nullable: true,
  description: 'Null when it is not known',
} as const;

const IsWithin = ({ minimum, maximum }: { minimum: number; maximum: number }) =>
  applyDecorators(IsInt(), Min(minimum), Max(maximum));

export class CreateBirthday {
  @ApiProperty({ minLength: 1, maxLength: NAME_MAX })
  @RequiredText(NAME_MAX)
  name: string;

  @ApiProperty(day)
  @IsWithin(day)
  day: number;

  @ApiProperty(month)
  @IsWithin(month)
  month: number;

  @ApiPropertyOptional(year)
  @IsOptional()
  @IsWithin(year)
  year?: number | null;
}

/** Omitted fields are left unchanged. */
export class UpdateBirthday {
  @ApiPropertyOptional({ minLength: 1, maxLength: NAME_MAX })
  @IsOmittable()
  @RequiredText(NAME_MAX)
  name?: string;

  @ApiPropertyOptional(day)
  @IsOmittable()
  @IsWithin(day)
  day?: number;

  @ApiPropertyOptional(month)
  @IsOmittable()
  @IsWithin(month)
  month?: number;

  @ApiPropertyOptional(year)
  @IsOptional()
  @IsWithin(year)
  year?: number | null;
}

export const BirthdaySort = {
  name: 'name',
  date: 'date',
  nextDate: 'nextDate',
} as const;
export type BirthdaySort = (typeof BirthdaySort)[keyof typeof BirthdaySort];

export class ListBirthdays extends Paging {
  @OptionalEnum(ItemView, 'ItemView', 'Both active and archived unless given')
  view?: ItemView;

  @OptionalEnum(
    BirthdaySort,
    'BirthdaySort',
    'The soonest first unless given. `date` is the day in the year, whatever the year of birth',
  )
  sort?: BirthdaySort;

  @SortDirectionParam()
  direction?: SortDirection;
}

export class Birthday {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'Whose birthday it is' })
  name: string;

  @ApiProperty(day)
  day: number;

  @ApiProperty(month)
  month: number;

  @ApiProperty(year)
  year: number | null;

  @ApiProperty({
    format: 'date',
    description:
      'When it is next, which can be today. In years without 29 February, that birthday is on the 28th',
  })
  nextDate: string;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'The age on that date. Null when the year is not known',
  })
  nextAge: number | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null while the birthday is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class BirthdayList extends Page {
  @ApiProperty({ type: [Birthday] })
  items: Birthday[];
}
