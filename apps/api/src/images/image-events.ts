import type { BaseEvent } from '../events/event.js';
import type { Image } from '../generated/prisma/client.js';

/** What events say about an image. */
interface ImageState {
  taskId: string | null;
  projectId: string | null;
  areaId: string | null;
  bookId: string | null;
  noteId: string | null;
  width: number;
  height: number;
  sizeBytes: number;
  createdAt: Date;
  deletedAt: Date | null;
}

export interface ImageCreatedEvent extends BaseEvent {
  name: 'image.created';
  data: { state: ImageState };
}

export interface ImageDeletedEvent extends BaseEvent {
  name: 'image.deleted';
  data: {
    changes: { deletedAt: { from: null; to: Date | null } };
    state: ImageState;
  };
}

// `image.restored` is only ever added by hand, without data: see docs/images.md.

const toState = (image: Image): ImageState => ({
  taskId: image.taskId,
  projectId: image.projectId,
  areaId: image.areaId,
  bookId: image.bookId,
  noteId: image.noteId,
  width: image.width,
  height: image.height,
  sizeBytes: image.sizeBytes,
  createdAt: image.createdAt,
  deletedAt: image.deletedAt,
});

const about = (image: Image) => ({
  item: { type: 'image' as const, id: image.id },
});

export const imageCreatedEvent = (image: Image): ImageCreatedEvent => ({
  name: 'image.created',
  ...about(image),
  data: { state: toState(image) },
});

export const imageDeletedEvent = (image: Image): ImageDeletedEvent => ({
  name: 'image.deleted',
  ...about(image),
  data: {
    changes: { deletedAt: { from: null, to: image.deletedAt } },
    state: toState(image),
  },
});
