import { describe, expect, it } from 'vitest';
import { ValidationException } from '../errors/validation.js';
import { changeDates, type ReadingDates } from './book-dates.js';

const YESTERDAY = '2026-07-01';
const TODAY = '2026-07-02';
const TOMORROW = '2026-07-03';

const wanted: ReadingDates = {
  status: 'want_to_read',
  startDate: null,
  finishDate: null,
};
const reading: ReadingDates = {
  status: 'reading',
  startDate: YESTERDAY,
  finishDate: null,
};
const read: ReadingDates = {
  status: 'read',
  startDate: YESTERDAY,
  finishDate: TODAY,
};

type Change = Partial<ReadingDates>;

it.each<[string, ReadingDates, Change, ReadingDates]>([
  [
    'fills in the start on becoming reading',
    wanted,
    { status: 'reading' },
    { ...reading, startDate: TODAY },
  ],
  [
    'keeps an earlier start on becoming reading',
    { ...wanted, startDate: YESTERDAY },
    { status: 'reading' },
    reading,
  ],
  [
    'uses a start given on becoming reading',
    wanted,
    { status: 'reading', startDate: YESTERDAY },
    reading,
  ],
  [
    'leaves out a start given as null',
    wanted,
    { status: 'reading', startDate: null },
    { ...reading, startDate: null },
  ],
  [
    'does not bring back a cleared start when nothing changes',
    { ...reading, startDate: null },
    { status: 'reading' },
    { ...reading, startDate: null },
  ],
  [
    'fills in the finish, but not the start, on becoming read',
    wanted,
    { status: 'read' },
    { ...read, startDate: null },
  ],
  [
    'uses a finish given on becoming read',
    reading,
    { status: 'read', finishDate: YESTERDAY },
    { ...read, finishDate: YESTERDAY },
  ],
  [
    'leaves out a finish given as null',
    reading,
    { status: 'read', finishDate: null },
    { ...read, finishDate: null },
  ],
  [
    'does not bring back a cleared finish when nothing changes',
    { ...read, finishDate: null },
    { status: 'read' },
    { ...read, finishDate: null },
  ],
  [
    'does not fill in a finish before the start',
    { ...reading, startDate: TOMORROW },
    { status: 'read' },
    { ...read, startDate: TOMORROW, finishDate: null },
  ],
  [
    'removes the finish, but not the start, when no longer read',
    read,
    { status: 'want_to_read' },
    { ...wanted, startDate: YESTERDAY },
  ],
  [
    'allows starting and finishing on the same day',
    read,
    { startDate: TODAY },
    { ...read, startDate: TODAY },
  ],
  [
    'clears either date',
    read,
    { startDate: null },
    { ...read, startDate: null },
  ],
  ['keeps both dates when neither changes', read, {}, read],
])('%s', (_, current, input, expected) => {
  expect(changeDates(current, input, TODAY)).toEqual(expected);
});

describe('rejects', () => {
  it.each<[string, ReadingDates, Change, string]>([
    [
      'a finish for a book that is not read',
      reading,
      { finishDate: TODAY },
      'finishDate',
    ],
    [
      'a finish given when no longer read',
      read,
      { status: 'reading', finishDate: TODAY },
      'finishDate',
    ],
    [
      'a finish before the start',
      { ...read, startDate: TODAY },
      { finishDate: YESTERDAY },
      'finishDate',
    ],
    ['a start after the finish', read, { startDate: TOMORROW }, 'startDate'],
  ])('%s', (_, current, input, field) => {
    let error: unknown;
    try {
      changeDates(current, input, TODAY);
    } catch (thrown) {
      error = thrown;
    }
    expect(error).toBeInstanceOf(ValidationException);
    expect(error).toMatchObject({ fields: [{ field }] });
  });
});
