import {
  findChanges,
  lengthOf,
  type BaseEvent,
  type Changes,
} from '../events/event.js';
import type { HabitPeriod } from '../generated/prisma/enums.js';
import { newestTarget, pausedOn, type HabitRow } from './habit-row.js';

/** What events say about a habit. Its days have their own. */
interface HabitState {
  nameLength: number;
  reasonLength: number;
  unitLength: number; // 0 if it counts how many times it was done
  step: number;
  targetAmount: number;
  targetPeriod: HabitPeriod;
  targetStartsOn: string;
  pausedOn: string | null;
  archivedAt: Date | null;
  createdAt: Date;
}

export interface HabitCreatedEvent extends BaseEvent {
  name: 'habit.created';
  data: { state: HabitState };
}

export interface HabitUpdatedEvent extends BaseEvent {
  name: 'habit.updated';
  data: { changes: Changes<HabitState>; state: HabitState };
}

export interface HabitPausedEvent extends BaseEvent {
  name: 'habit.paused';
  data: { changes: Changes<HabitState>; state: HabitState };
}

export interface HabitResumedEvent extends BaseEvent {
  name: 'habit.resumed';
  data: { changes: Changes<HabitState>; state: HabitState };
}

export interface HabitArchivedEvent extends BaseEvent {
  name: 'habit.archived';
  data: { changes: Changes<HabitState>; state: HabitState };
}

export interface HabitRestoredEvent extends BaseEvent {
  name: 'habit.restored';
  data: { changes: Changes<HabitState>; state: HabitState };
}

const toState = (habit: HabitRow): HabitState => {
  const target = newestTarget(habit);
  return {
    nameLength: lengthOf(habit.name),
    reasonLength: lengthOf(habit.reason),
    unitLength: lengthOf(habit.unit),
    step: habit.step.toNumber(),
    targetAmount: target.amount,
    targetPeriod: target.period,
    targetStartsOn: target.startsOn,
    pausedOn: pausedOn(habit),
    archivedAt: habit.archivedAt,
    createdAt: habit.createdAt,
  };
};

/** The text behind each length, which is only compared and never recorded. */
const toText = (habit: HabitRow) => ({
  nameLength: habit.name,
  reasonLength: habit.reason,
  unitLength: habit.unit,
});

const about = (habit: HabitRow) => ({
  item: { type: 'habit' as const, id: habit.id },
});

const toChange = (before: HabitRow, after: HabitRow) => ({
  changes: findChanges(before, after, toState, toText),
  state: toState(after),
});

export const habitCreatedEvent = (habit: HabitRow): HabitCreatedEvent => ({
  name: 'habit.created',
  ...about(habit),
  data: { state: toState(habit) },
});

export const habitUpdatedEvent = (
  before: HabitRow,
  after: HabitRow,
): HabitUpdatedEvent => ({
  name: 'habit.updated',
  ...about(after),
  data: toChange(before, after),
});

export const habitPausedEvent = (
  before: HabitRow,
  after: HabitRow,
): HabitPausedEvent => ({
  name: 'habit.paused',
  ...about(after),
  data: toChange(before, after),
});

export const habitResumedEvent = (
  before: HabitRow,
  after: HabitRow,
): HabitResumedEvent => ({
  name: 'habit.resumed',
  ...about(after),
  data: toChange(before, after),
});

export const habitArchivedEvent = (
  before: HabitRow,
  after: HabitRow,
): HabitArchivedEvent => ({
  name: 'habit.archived',
  ...about(after),
  data: toChange(before, after),
});

export const habitRestoredEvent = (
  before: HabitRow,
  after: HabitRow,
): HabitRestoredEvent => ({
  name: 'habit.restored',
  ...about(after),
  data: toChange(before, after),
});
