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
  data: {
    changes: { archivedAt: { from: null; to: Date | null } };
    state: NoteState;
  };
}

export interface NoteRestoredEvent extends BaseEvent {
  name: 'note.restored';
  data: {
    changes: { archivedAt: { from: Date | null; to: null } };
    state: NoteState;
  };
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

/** The text behind each length, which is only compared and never recorded. */
const toText = (note: NoteRow) => ({
  titleLength: note.title,
  descriptionLength: note.description,
});

const about = (note: NoteRow) => ({
  item: { type: 'note' as const, id: note.id },
});

export const noteCreatedEvent = (note: NoteRow): NoteCreatedEvent => ({
  name: 'note.created',
  ...about(note),
  data: { state: toState(note) },
});

export const noteUpdatedEvent = (
  before: NoteRow,
  after: NoteRow,
): NoteUpdatedEvent => ({
  name: 'note.updated',
  ...about(after),
  data: {
    changes: findChanges(before, after, toState, toText),
    state: toState(after),
  },
});

export const noteArchivedEvent = (note: NoteRow): NoteArchivedEvent => ({
  name: 'note.archived',
  ...about(note),
  data: {
    changes: { archivedAt: { from: null, to: note.archivedAt } },
    state: toState(note),
  },
});

export const noteRestoredEvent = (
  before: NoteRow,
  after: NoteRow,
): NoteRestoredEvent => ({
  name: 'note.restored',
  ...about(after),
  data: {
    changes: { archivedAt: { from: before.archivedAt, to: null } },
    state: toState(after),
  },
});
