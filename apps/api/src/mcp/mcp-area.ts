import { z } from 'zod';
import type { Area } from '../areas/area.dto.js';

/**
 * Everything that Claude can see about an area. Whatever is here is sent to
 * Anthropic, so the owner must approve each field before it is added.
 */
export const areaSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().describe('Markdown'),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/** Copies each field by name, so that a new one is not included by default. */
export const toClaudeArea = (area: Area): z.infer<typeof areaSchema> => ({
  id: area.id,
  name: area.name,
  description: area.description,
  archivedAt: area.archivedAt?.toISOString() ?? null,
  createdAt: area.createdAt.toISOString(),
  updatedAt: area.updatedAt.toISOString(),
});
