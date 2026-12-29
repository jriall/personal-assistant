import {
  findChanges,
  lengthOf,
  type BaseEvent,
  type Changes,
} from '../events/event.js';
import type { Note } from '../generated/prisma/client.js';

/** What events say about a note. */
interface NoteState {
  titleLength: number;
  descriptionLength: number;
  projectId: string | null;
  areaId: string | null; // empty in a project, whose own events say its area
  archivedAt: Date | null;
  createdAt: Date;
}

export interface NoteCreatedEvent extends BaseEvent {
  name: 'note.created';
  data: { state: NoteState };
}

export interface NoteUpdatedEvent extends BaseEvent {
  name: 'note.updated';
  data: { changes: Changes<NoteState>; state: NoteState };
}

export interface NoteArchivedEvent extends BaseEvent {
  name: 'note.archived';
  data: { changes: Changes<NoteState>; state: NoteState };
}

export interface NoteRestoredEvent extends BaseEvent {
  name: 'note.restored';
  data: { changes: Changes<NoteState>; state: NoteState };
}

type NoteRow = Omit<Note, 'userId'>;

const toState = (note: NoteRow): NoteState => ({
  titleLength: lengthOf(note.title),
  descriptionLength: lengthOf(note.description),
  projectId: note.projectId,
  areaId: note.areaId,
  archivedAt: note.archivedAt,
  createdAt: note.createdAt,
});

export const noteCreatedEvent = (note: NoteRow): NoteCreatedEvent => ({
  name: 'note.created',
  itemType: 'note',
  itemId: note.id,
  data: { state: toState(note) },
});

export const noteUpdatedEvent = (
  before: NoteRow,
  after: NoteRow,
): NoteUpdatedEvent => ({
  name: 'note.updated',
  itemType: 'note',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});

export const noteArchivedEvent = (
  before: NoteRow,
  after: NoteRow,
): NoteArchivedEvent => ({
  name: 'note.archived',
  itemType: 'note',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});

export const noteRestoredEvent = (
  before: NoteRow,
  after: NoteRow,
): NoteRestoredEvent => ({
  name: 'note.restored',
  itemType: 'note',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});
