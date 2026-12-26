import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  MaxLength,
  NotContains,
  ValidateIf,
} from 'class-validator';

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** Text of any length up to the maximum, kept exactly as given. */
export const Text = (maxLength: number) =>
  applyDecorators(
    IsString(),
    MaxLength(maxLength),
    // PostgreSQL cannot store this character in text.
    NotContains('\0', {
      message: '$property must not contain null characters',
    }),
  );

/** Text that cannot be blank, such as a name. Surrounding spaces are removed. */
export const RequiredText = (maxLength: number) =>
  applyDecorators(Trim(), IsNotEmpty(), Text(maxLength));

/** Allows a field to be omitted. Unlike IsOptional, this rejects null. */
export const IsOmittable = () =>
  ValidateIf((_, value: unknown) => value !== undefined);
