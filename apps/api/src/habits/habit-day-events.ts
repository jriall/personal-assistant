import { findChanges, type BaseEvent, type Changes } from '../events/event.js';
import type { HabitDay } from '../generated/prisma/client.js';
import { fromDatabaseDate } from '../dates/database-date.js';

/** What events say about how much of a habit was done on one day. */
interface HabitDayState {
  habitId: string;
  date: string;
  amount: number;
  createdAt: Date;
}

/** The first time that something was recorded on the day. */
export interface HabitDayCreatedEvent extends BaseEvent {
  name: 'habit_day.created';
  data: { state: HabitDayState };
}

export interface HabitDayUpdatedEvent extends BaseEvent {
  name: 'habit_day.updated';
  data: { changes: Changes<HabitDayState>; state: HabitDayState };
}

const toState = (day: HabitDay): HabitDayState => ({
  habitId: day.habitId,
  date: fromDatabaseDate(day.date),
  amount: day.amount.toNumber(),
  createdAt: day.createdAt,
});

const about = (day: HabitDay) => ({
  item: { type: 'habit_day' as const, id: day.id },
});

export const habitDayCreatedEvent = (day: HabitDay): HabitDayCreatedEvent => ({
  name: 'habit_day.created',
  ...about(day),
  data: { state: toState(day) },
});

export const habitDayUpdatedEvent = (
  before: HabitDay,
  after: HabitDay,
): HabitDayUpdatedEvent => ({
  name: 'habit_day.updated',
  ...about(after),
  data: {
    changes: findChanges(before, after, toState, () => ({})),
    state: toState(after),
  },
});
