import { ValidateBy } from 'class-validator';

function isDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  // JavaScript moves dates such as 30 February into the next month, and
  // PostgreSQL has no year 0.
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value) &&
    !value.startsWith('0000')
  );
}

/** A real calendar date without a time, as YYYY-MM-DD. */
export const IsDateOnly = () =>
  ValidateBy({
    name: 'isDateOnly',
    validator: {
      validate: isDate,
      defaultMessage: () => '$property must be a date in the form YYYY-MM-DD',
    },
  });

/** Prisma represents a date without a time as midnight UTC. */
export const toDatabaseDate = (date: string) => new Date(date);
export const fromDatabaseDate = (date: Date) => date.toISOString().slice(0, 10);
