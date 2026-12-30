import { applyDecorators } from '@nestjs/common';
import { IsNumber, Max, Min } from 'class-validator';

export const AMOUNT_MAX = 1_000_000;

/** The database keeps 2 decimal places. */
export const IsAmount = (minimum: number) =>
  applyDecorators(
    IsNumber({ maxDecimalPlaces: 2 }),
    Min(minimum),
    Max(AMOUNT_MAX),
  );
