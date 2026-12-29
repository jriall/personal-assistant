import {
  findChanges,
  lengthOf,
  type BaseEvent,
  type Changes,
} from '../events/event.js';
import type { Birthday } from '../generated/prisma/client.js';

/** What events say about a birthday. */
interface BirthdayState {
  nameLength: number;
  day: number;
  month: number;
  year: number | null;
  archivedAt: Date | null;
  createdAt: Date;
}

export interface BirthdayCreatedEvent extends BaseEvent {
  name: 'birthday.created';
  data: { state: BirthdayState };
}

export interface BirthdayUpdatedEvent extends BaseEvent {
  name: 'birthday.updated';
  data: { changes: Changes<BirthdayState>; state: BirthdayState };
}

export interface BirthdayArchivedEvent extends BaseEvent {
  name: 'birthday.archived';
  data: {
    changes: { archivedAt: { from: null; to: Date | null } };
    state: BirthdayState;
  };
}

export interface BirthdayRestoredEvent extends BaseEvent {
  name: 'birthday.restored';
  data: {
    changes: { archivedAt: { from: Date | null; to: null } };
    state: BirthdayState;
  };
}

const toState = (birthday: Birthday): BirthdayState => ({
  nameLength: lengthOf(birthday.name),
  day: birthday.day,
  month: birthday.month,
  year: birthday.year,
  archivedAt: birthday.archivedAt,
  createdAt: birthday.createdAt,
});

/** The text behind each length, which is only compared and never recorded. */
const toText = (birthday: Birthday) => ({
  nameLength: birthday.name,
});

const about = (birthday: Birthday) => ({
  item: { type: 'birthday' as const, id: birthday.id },
});

export const birthdayCreatedEvent = (
  birthday: Birthday,
): BirthdayCreatedEvent => ({
  name: 'birthday.created',
  ...about(birthday),
  data: { state: toState(birthday) },
});

export const birthdayUpdatedEvent = (
  before: Birthday,
  after: Birthday,
): BirthdayUpdatedEvent => ({
  name: 'birthday.updated',
  ...about(after),
  data: {
    changes: findChanges(before, after, toState, toText),
    state: toState(after),
  },
});

export const birthdayArchivedEvent = (
  birthday: Birthday,
): BirthdayArchivedEvent => ({
  name: 'birthday.archived',
  ...about(birthday),
  data: {
    changes: { archivedAt: { from: null, to: birthday.archivedAt } },
    state: toState(birthday),
  },
});

export const birthdayRestoredEvent = (
  before: Birthday,
  after: Birthday,
): BirthdayRestoredEvent => ({
  name: 'birthday.restored',
  ...about(after),
  data: {
    changes: { archivedAt: { from: before.archivedAt, to: null } },
    state: toState(after),
  },
});
