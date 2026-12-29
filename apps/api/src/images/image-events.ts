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

export interface ImageCreated extends BaseEvent {
  name: 'image.created';
  data: { state: ImageState };
}

export interface ImageDeleted extends BaseEvent {
  name: 'image.deleted';
  data: {
    changes: { deletedAt: { from: null; to: Date | null } };
    state: ImageState;
  };
}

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

export const imageCreated = (image: Image): ImageCreated => ({
  name: 'image.created',
  itemType: 'image',
  itemId: image.id,
  data: { state: toState(image) },
});

export const imageDeleted = (image: Image): ImageDeleted => ({
  name: 'image.deleted',
  itemType: 'image',
  itemId: image.id,
  data: {
    changes: { deletedAt: { from: null, to: image.deletedAt } },
    state: toState(image),
  },
});
