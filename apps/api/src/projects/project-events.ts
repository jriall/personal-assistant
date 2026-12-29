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

export interface ProjectCreated extends BaseEvent {
  name: 'project.created';
  data: { state: ProjectState };
}

export interface ProjectChanged extends BaseEvent {
  name: 'project.updated' | 'project.archived' | 'project.restored';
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

export const projectCreated = (project: Project): ProjectCreated => ({
  name: 'project.created',
  itemType: 'project',
  itemId: project.id,
  data: { state: toState(project) },
});

export const projectChanged = (
  name: ProjectChanged['name'],
  before: Project,
  after: Project,
): ProjectChanged => ({
  name,
  itemType: 'project',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});
