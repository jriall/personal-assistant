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
  data: {
    changes: { archivedAt: { from: null; to: Date | null } };
    state: BookState;
  };
}

export interface BookRestoredEvent extends BaseEvent {
  name: 'book.restored';
  data: {
    changes: { archivedAt: { from: Date | null; to: null } };
    state: BookState;
  };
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

/** The text behind each length, which is only compared and never recorded. */
const toText = (book: Book) => ({
  titleLength: book.title,
  authorLength: book.author,
  descriptionLength: book.description,
});

const about = (book: Book) => ({
  item: { type: 'book' as const, id: book.id },
});

export const bookCreatedEvent = (book: Book): BookCreatedEvent => ({
  name: 'book.created',
  ...about(book),
  data: { state: toState(book) },
});

export const bookUpdatedEvent = (
  before: Book,
  after: Book,
): BookUpdatedEvent => ({
  name: 'book.updated',
  ...about(after),
  data: {
    changes: findChanges(before, after, toState, toText),
    state: toState(after),
  },
});

export const bookArchivedEvent = (book: Book): BookArchivedEvent => ({
  name: 'book.archived',
  ...about(book),
  data: {
    changes: { archivedAt: { from: null, to: book.archivedAt } },
    state: toState(book),
  },
});

export const bookRestoredEvent = (
  before: Book,
  after: Book,
): BookRestoredEvent => ({
  name: 'book.restored',
  ...about(after),
  data: {
    changes: { archivedAt: { from: before.archivedAt, to: null } },
    state: toState(after),
  },
});
