import {
  findChanges,
  lengthOf,
  type BaseEvent,
  type Changes,
} from '../events/event.js';
import type { Area } from './area.dto.js';

/** What events say about an area. */
interface AreaState {
  nameLength: number;
  descriptionLength: number;
  archivedAt: Date | null;
  createdAt: Date;
}

export interface AreaCreatedEvent extends BaseEvent {
  name: 'area.created';
  data: { state: AreaState };
}

export interface AreaUpdatedEvent extends BaseEvent {
  name: 'area.updated';
  data: { changes: Changes<AreaState>; state: AreaState };
}

export interface AreaArchivedEvent extends BaseEvent {
  name: 'area.archived';
  data: {
    changes: { archivedAt: { from: null; to: Date | null } };
    state: AreaState;
  };
}

export interface AreaRestoredEvent extends BaseEvent {
  name: 'area.restored';
  data: {
    changes: { archivedAt: { from: Date | null; to: null } };
    state: AreaState;
  };
}

const toState = (area: Area): AreaState => ({
  nameLength: lengthOf(area.name),
  descriptionLength: lengthOf(area.description),
  archivedAt: area.archivedAt,
  createdAt: area.createdAt,
});

/** The text behind each length, which is only compared and never recorded. */
const toText = (area: Area) => ({
  nameLength: area.name,
  descriptionLength: area.description,
});

const about = (area: Area) => ({
  item: { type: 'area' as const, id: area.id },
});

export const areaCreatedEvent = (area: Area): AreaCreatedEvent => ({
  name: 'area.created',
  ...about(area),
  data: { state: toState(area) },
});

export const areaUpdatedEvent = (
  before: Area,
  after: Area,
): AreaUpdatedEvent => ({
  name: 'area.updated',
  ...about(after),
  data: {
    changes: findChanges(before, after, toState, toText),
    state: toState(after),
  },
});

export const areaArchivedEvent = (area: Area): AreaArchivedEvent => ({
  name: 'area.archived',
  ...about(area),
  data: {
    changes: { archivedAt: { from: null, to: area.archivedAt } },
    state: toState(area),
  },
});

export const areaRestoredEvent = (
  before: Area,
  after: Area,
): AreaRestoredEvent => ({
  name: 'area.restored',
  ...about(after),
  data: {
    changes: { archivedAt: { from: before.archivedAt, to: null } },
    state: toState(after),
  },
});
