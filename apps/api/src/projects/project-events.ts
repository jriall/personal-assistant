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
  data: {
    changes: { archivedAt: { from: null; to: Date | null } };
    state: ProjectState;
  };
}

export interface ProjectRestoredEvent extends BaseEvent {
  name: 'project.restored';
  data: {
    changes: { archivedAt: { from: Date | null; to: null } };
    state: ProjectState;
  };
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

/** The text behind each length, which is only compared and never recorded. */
const toText = (project: Project) => ({
  nameLength: project.name,
  descriptionLength: project.description,
});

const about = (project: Project) => ({
  itemType: 'project',
  itemId: project.id,
});

export const projectCreatedEvent = (project: Project): ProjectCreatedEvent => ({
  name: 'project.created',
  ...about(project),
  data: { state: toState(project) },
});

export const projectUpdatedEvent = (
  before: Project,
  after: Project,
): ProjectUpdatedEvent => ({
  name: 'project.updated',
  ...about(after),
  data: {
    changes: findChanges(before, after, toState, toText),
    state: toState(after),
  },
});

export const projectArchivedEvent = (
  project: Project,
): ProjectArchivedEvent => ({
  name: 'project.archived',
  ...about(project),
  data: {
    changes: { archivedAt: { from: null, to: project.archivedAt } },
    state: toState(project),
  },
});

export const projectRestoredEvent = (
  before: Project,
  after: Project,
): ProjectRestoredEvent => ({
  name: 'project.restored',
  ...about(after),
  data: {
    changes: { archivedAt: { from: before.archivedAt, to: null } },
    state: toState(after),
  },
});
