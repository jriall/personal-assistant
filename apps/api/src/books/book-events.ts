import {
  findChanges,
  lengthOf,
  type BaseEvent,
  type Changes,
} from '../events/event.js';
import type { Book } from './book.dto.js';

/** What events say about a book. */
interface BookState {
  titleLength: number;
  authorLength: number;
  descriptionLength: number;
  status: Book['status'];
  rating: number | null;
  startDate: string | null;
  finishDate: string | null;
  areaIds: string[]; // always in the same order
  archivedAt: Date | null;
  createdAt: Date;
}

export interface BookCreated extends BaseEvent {
  name: 'book.created';
  data: { state: BookState };
}

export interface BookChanged extends BaseEvent {
  name: 'book.updated' | 'book.archived' | 'book.restored';
  data: { changes: Changes<BookState>; state: BookState };
}

const toState = (book: Book): BookState => ({
  titleLength: lengthOf(book.title),
  authorLength: lengthOf(book.author),
  descriptionLength: lengthOf(book.description),
  status: book.status,
  rating: book.rating,
  startDate: book.startDate,
  finishDate: book.finishDate,
  areaIds: book.areaIds.toSorted(),
  archivedAt: book.archivedAt,
  createdAt: book.createdAt,
});

export const bookCreated = (book: Book): BookCreated => ({
  name: 'book.created',
  itemType: 'book',
  itemId: book.id,
  data: { state: toState(book) },
});

export const bookChanged = (
  name: BookChanged['name'],
  before: Book,
  after: Book,
): BookChanged => ({
  name,
  itemType: 'book',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});
