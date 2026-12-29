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
  data: { changes: Changes<AreaState>; state: AreaState };
}

export interface AreaRestoredEvent extends BaseEvent {
  name: 'area.restored';
  data: { changes: Changes<AreaState>; state: AreaState };
}

const toState = (area: Area): AreaState => ({
  nameLength: lengthOf(area.name),
  descriptionLength: lengthOf(area.description),
  archivedAt: area.archivedAt,
  createdAt: area.createdAt,
});

export const areaCreatedEvent = (area: Area): AreaCreatedEvent => ({
  name: 'area.created',
  itemType: 'area',
  itemId: area.id,
  data: { state: toState(area) },
});

export const areaUpdatedEvent = (
  before: Area,
  after: Area,
): AreaUpdatedEvent => ({
  name: 'area.updated',
  itemType: 'area',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});

export const areaArchivedEvent = (
  before: Area,
  after: Area,
): AreaArchivedEvent => ({
  name: 'area.archived',
  itemType: 'area',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});

export const areaRestoredEvent = (
  before: Area,
  after: Area,
): AreaRestoredEvent => ({
  name: 'area.restored',
  itemType: 'area',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});
