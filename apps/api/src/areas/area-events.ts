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

export interface AreaCreated extends BaseEvent {
  name: 'area.created';
  data: { state: AreaState };
}

export interface AreaChanged extends BaseEvent {
  name: 'area.updated' | 'area.archived' | 'area.restored';
  data: { changes: Changes<AreaState>; state: AreaState };
}

const toState = (area: Area): AreaState => ({
  nameLength: lengthOf(area.name),
  descriptionLength: lengthOf(area.description),
  archivedAt: area.archivedAt,
  createdAt: area.createdAt,
});

export const areaCreated = (area: Area): AreaCreated => ({
  name: 'area.created',
  itemType: 'area',
  itemId: area.id,
  data: { state: toState(area) },
});

export const areaChanged = (
  name: AreaChanged['name'],
  before: Area,
  after: Area,
): AreaChanged => ({
  name,
  itemType: 'area',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});
