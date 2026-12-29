import {
  findChanges,
  lengthOf,
  type BaseEvent,
  type Changes,
} from '../events/event.js';
import type { Project } from './project.dto.js';

/** What events say about a project. */
interface ProjectState {
  nameLength: number;
  descriptionLength: number;
  status: Project['status'];
  dueDate: string | null;
  areaId: string | null;
  archivedAt: Date | null;
  createdAt: Date;
}

export interface ProjectCreatedEvent extends BaseEvent {
  name: 'project.created';
  data: { state: ProjectState };
}

export interface ProjectUpdatedEvent extends BaseEvent {
  name: 'project.updated';
  data: { changes: Changes<ProjectState>; state: ProjectState };
}

export interface ProjectArchivedEvent extends BaseEvent {
  name: 'project.archived';
  data: { changes: Changes<ProjectState>; state: ProjectState };
}

export interface ProjectRestoredEvent extends BaseEvent {
  name: 'project.restored';
  data: { changes: Changes<ProjectState>; state: ProjectState };
}

const toState = (project: Project): ProjectState => ({
  nameLength: lengthOf(project.name),
  descriptionLength: lengthOf(project.description),
  status: project.status,
  dueDate: project.dueDate,
  areaId: project.areaId,
  archivedAt: project.archivedAt,
  createdAt: project.createdAt,
});

export const projectCreatedEvent = (project: Project): ProjectCreatedEvent => ({
  name: 'project.created',
  itemType: 'project',
  itemId: project.id,
  data: { state: toState(project) },
});

export const projectUpdatedEvent = (
  before: Project,
  after: Project,
): ProjectUpdatedEvent => ({
  name: 'project.updated',
  itemType: 'project',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});

export const projectArchivedEvent = (
  before: Project,
  after: Project,
): ProjectArchivedEvent => ({
  name: 'project.archived',
  itemType: 'project',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});

export const projectRestoredEvent = (
  before: Project,
  after: Project,
): ProjectRestoredEvent => ({
  name: 'project.restored',
  itemType: 'project',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});
