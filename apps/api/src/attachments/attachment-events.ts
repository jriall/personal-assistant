import { lengthOf, type BaseEvent } from '../events/event.js';
import type { Attachment } from '../generated/prisma/client.js';

/** What events say about an attachment. */
interface AttachmentState {
  taskId: string | null;
  projectId: string | null;
  areaId: string | null;
  bookId: string | null;
  noteId: string | null;
  nameLength: number;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
  deletedAt: Date | null;
}

export interface AttachmentCreatedEvent extends BaseEvent {
  name: 'attachment.created';
  data: { state: AttachmentState };
}

export interface AttachmentDeletedEvent extends BaseEvent {
  name: 'attachment.deleted';
  data: {
    changes: { deletedAt: { from: null; to: Date | null } };
    state: AttachmentState;
  };
}

// `attachment.restored` is only ever added by hand: see docs/attachments.md.

const toState = (attachment: Attachment): AttachmentState => ({
  taskId: attachment.taskId,
  projectId: attachment.projectId,
  areaId: attachment.areaId,
  bookId: attachment.bookId,
  noteId: attachment.noteId,
  nameLength: lengthOf(attachment.name),
  mimeType: attachment.mimeType,
  sizeBytes: attachment.sizeBytes,
  createdAt: attachment.createdAt,
  deletedAt: attachment.deletedAt,
});

const about = (attachment: Attachment) => ({
  item: { type: 'attachment' as const, id: attachment.id },
});

export const attachmentCreatedEvent = (
  attachment: Attachment,
): AttachmentCreatedEvent => ({
  name: 'attachment.created',
  ...about(attachment),
  data: { state: toState(attachment) },
});

export const attachmentDeletedEvent = (
  attachment: Attachment,
): AttachmentDeletedEvent => ({
  name: 'attachment.deleted',
  ...about(attachment),
  data: {
    changes: { deletedAt: { from: null, to: attachment.deletedAt } },
    state: toState(attachment),
  },
});
