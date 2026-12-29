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

export interface NoteCreated extends BaseEvent {
  name: 'note.created';
  data: { state: NoteState };
}

export interface NoteChanged extends BaseEvent {
  name: 'note.updated' | 'note.archived' | 'note.restored';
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

export const noteCreated = (note: NoteRow): NoteCreated => ({
  name: 'note.created',
  itemType: 'note',
  itemId: note.id,
  data: { state: toState(note) },
});

export const noteChanged = (
  name: NoteChanged['name'],
  before: NoteRow,
  after: NoteRow,
): NoteChanged => ({
  name,
  itemType: 'note',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});
