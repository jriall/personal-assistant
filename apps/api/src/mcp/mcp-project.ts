import { z } from 'zod';
import { ProjectStatus } from '../generated/prisma/enums.js';
import type { Project } from '../projects/project.dto.js';
import { nameOf, type Names } from './names.service.js';

/**
 * Everything that Claude can see about a project. Whatever is here is sent to
 * Anthropic, so the owner must approve each field before it is added.
 */
export const projectSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  status: z
    .enum(ProjectStatus)
    .describe("Its own progress, which is separate from its tasks'"),
  dueDate: z.string().nullable().describe('YYYY-MM-DD'),
  area: z.string().nullable().describe('Name of its area'),
  description: z.string().nullable().describe('Markdown'),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/** Copies each field by name, so that a new one is not included by default. */
export const toClaudeProject = (
  project: Project,
  names: Names,
): z.infer<typeof projectSchema> => ({
  id: project.id,
  name: project.name,
  status: project.status,
  dueDate: project.dueDate,
  area: nameOf(names, project.areaId),
  description: project.description,
  archivedAt: project.archivedAt?.toISOString() ?? null,
  createdAt: project.createdAt.toISOString(),
  updatedAt: project.updatedAt.toISOString(),
});
