import { z } from 'zod';
import type { Birthday } from '../birthdays/birthday.dto.js';

/**
 * Everything that Claude can see about a birthday. Whatever is here is sent to
 * Anthropic, so the owner must approve each field before it is added.
 */
export const birthdaySchema = z.strictObject({
  id: z.string(),
  name: z.string().describe('Whose birthday it is'),
  day: z.int(),
  month: z.int(),
  year: z.int().nullable().describe('Null if it is not known'),
  nextDate: z
    .string()
    .describe(
      'YYYY-MM-DD. When it is next, which can be today. In years without 29 February, that birthday is on the 28th',
    ),
  nextAge: z
    .int()
    .nullable()
    .describe('The age on that date. Null if the year is not known'),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/** Copies each field by name, so that a new one is not included by default. */
export const toClaudeBirthday = (
  birthday: Birthday,
): z.infer<typeof birthdaySchema> => ({
  id: birthday.id,
  name: birthday.name,
  day: birthday.day,
  month: birthday.month,
  year: birthday.year,
  nextDate: birthday.nextDate,
  nextAge: birthday.nextAge,
  archivedAt: birthday.archivedAt?.toISOString() ?? null,
  createdAt: birthday.createdAt.toISOString(),
  updatedAt: birthday.updatedAt.toISOString(),
});
