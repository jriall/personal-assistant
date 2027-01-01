import type { BaseEvent } from '../events/event.js';
import type { Cover } from '../generated/prisma/client.js';

/** What events say about a cover. */
interface CoverState {
  projectId: string | null;
  areaId: string | null;
  bookId: string | null;
  noteId: string | null;
  width: number;
  height: number;
  sizeBytes: number;
  /** From 0 for the top to 100 for the bottom. */
  position: number;
  createdAt: Date;
  deletedAt: Date | null;
}

export interface CoverCreatedEvent extends BaseEvent {
  name: 'cover.created';
  data: { state: CoverState };
}

/** It was moved up or down. Another image is another cover. */
export interface CoverUpdatedEvent extends BaseEvent {
  name: 'cover.updated';
  data: {
    changes: { position: { from: number; to: number } };
    state: CoverState;
  };
}

/** It was removed, or replaced by one created in the same request. */
export interface CoverDeletedEvent extends BaseEvent {
  name: 'cover.deleted';
  data: {
    changes: { deletedAt: { from: null; to: Date | null } };
    state: CoverState;
  };
}

// `cover.restored` is only ever added by hand: see docs/covers.md.

const toState = (cover: Cover): CoverState => ({
  projectId: cover.projectId,
  areaId: cover.areaId,
  bookId: cover.bookId,
  noteId: cover.noteId,
  width: cover.width,
  height: cover.height,
  sizeBytes: cover.sizeBytes,
  position: cover.position,
  createdAt: cover.createdAt,
  deletedAt: cover.deletedAt,
});

const about = (cover: Cover) => ({
  item: { type: 'cover' as const, id: cover.id },
});

export const coverCreatedEvent = (cover: Cover): CoverCreatedEvent => ({
  name: 'cover.created',
  ...about(cover),
  data: { state: toState(cover) },
});

export const coverUpdatedEvent = (
  before: Cover,
  after: Cover,
): CoverUpdatedEvent => ({
  name: 'cover.updated',
  ...about(after),
  data: {
    changes: { position: { from: before.position, to: after.position } },
    state: toState(after),
  },
});

export const coverDeletedEvent = (cover: Cover): CoverDeletedEvent => ({
  name: 'cover.deleted',
  ...about(cover),
  data: {
    changes: { deletedAt: { from: null, to: cover.deletedAt } },
    state: toState(cover),
  },
});
