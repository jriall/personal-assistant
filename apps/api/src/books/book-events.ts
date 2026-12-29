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

export interface BookCreatedEvent extends BaseEvent {
  name: 'book.created';
  data: { state: BookState };
}

export interface BookUpdatedEvent extends BaseEvent {
  name: 'book.updated';
  data: { changes: Changes<BookState>; state: BookState };
}

export interface BookArchivedEvent extends BaseEvent {
  name: 'book.archived';
  data: { changes: Changes<BookState>; state: BookState };
}

export interface BookRestoredEvent extends BaseEvent {
  name: 'book.restored';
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

export const bookCreatedEvent = (book: Book): BookCreatedEvent => ({
  name: 'book.created',
  itemType: 'book',
  itemId: book.id,
  data: { state: toState(book) },
});

export const bookUpdatedEvent = (
  before: Book,
  after: Book,
): BookUpdatedEvent => ({
  name: 'book.updated',
  itemType: 'book',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});

export const bookArchivedEvent = (
  before: Book,
  after: Book,
): BookArchivedEvent => ({
  name: 'book.archived',
  itemType: 'book',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});

export const bookRestoredEvent = (
  before: Book,
  after: Book,
): BookRestoredEvent => ({
  name: 'book.restored',
  itemType: 'book',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});
