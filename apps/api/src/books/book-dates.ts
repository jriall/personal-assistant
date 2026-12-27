import { ValidationException } from '../errors/validation.js';
import type { BookStatus } from '../generated/prisma/enums.js';

/** Dates have no time, and look like 2026-07-03. */
export type ReadingDates = {
  status: BookStatus;
  startDate: string | null;
  finishDate: string | null;
};

/**
 * Works out a book's status and dates after a change, or throws if they would
 * break a rule. A date that was given, even as null, is never filled in.
 */
export function changeDates(
  current: ReadingDates,
  input: Partial<ReadingDates>,
  today: string,
): ReadingDates {
  const status = input.status ?? current.status;
  // Sending the same status again must not bring back a date that was cleared.
  const becomes = (next: BookStatus) =>
    status === next && current.status !== next;

  let { startDate = current.startDate, finishDate } = input;
  if (becomes('reading') && input.startDate === undefined) {
    startDate ??= today;
  }

  if (status !== 'read') {
    if (finishDate) {
      throw invalid(
        'finishDate',
        'Only a book that has been read can have a finish date',
      );
    }
    return { status, startDate, finishDate: null };
  }

  if (finishDate === undefined) {
    finishDate = current.finishDate;
    // The start can be later than today, such as when it was entered in a time
    // zone that is ahead. The user did not choose this date, so leave it out.
    if (becomes('read') && (!startDate || startDate <= today)) {
      finishDate ??= today;
    }
  }
  if (startDate && finishDate && finishDate < startDate) {
    throw input.finishDate
      ? invalid('finishDate', 'The finish date is before the start date')
      : invalid('startDate', 'The start date is after the finish date');
  }
  return { status, startDate, finishDate };
}

const invalid = (field: string, message: string) =>
  new ValidationException([{ field, messages: [message] }]);
