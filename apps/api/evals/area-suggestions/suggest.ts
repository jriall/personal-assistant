import { z } from 'zod';
import type { Suggestion } from '../../src/area-suggestions/prompt.js';

/** What may be suggested. The description is for Claude, and may be empty. */
export const Areas = z
  .array(z.object({ name: z.string().min(1), description: z.string() }))
  .min(1);
export type Areas = z.infer<typeof Areas>;

/** The best answer comes first, then any others that are also right. `null` is no area. */
export const LabelledTasks = z
  .array(
    z.object({
      title: z.string().min(1),
      areas: z.array(z.string().nullable()).min(1),
    }),
  )
  .min(1);
export type LabelledTask = z.infer<typeof LabelledTasks>[number];

/** Shows Claude some tasks that have been sorted, after the real prompt. */
export function writeExamples(areas: Areas, examples: LabelledTask[]): string {
  if (examples.length === 0) return '';
  const shown = examples.map(({ title, areas: [best] }) => {
    const index = areas.findIndex(({ name }) => name === best);
    return `${JSON.stringify(title)} -> ${index + 1}`;
  });
  return `\n\nThe user has sorted these tasks before:\n${shown.join('\n')}`;
}

export interface Result {
  task: LabelledTask;
  /** The name of the area. */
  suggestion: Suggestion<string>;
}

export function isRight({ task, suggestion }: Result): boolean {
  return suggestion !== 'unusable' && task.areas.includes(suggestion.area);
}

export function score(results: Result[]) {
  const suggested = results.filter(
    ({ suggestion }) => suggestion !== 'unusable' && suggestion.area !== null,
  );
  // What always suggesting the most common area would get right.
  const counts = new Map<string, number>();
  for (const area of results.flatMap(({ task }) => task.areas)) {
    if (area === null) continue;
    counts.set(area, (counts.get(area) ?? 0) + 1);
  }
  return {
    tasks: results.length,
    suggested: suggested.length,
    right: suggested.filter(isRight).length,
    /** Suggested for a task that needs no area. */
    unwanted: suggested.filter(({ task }) =>
      task.areas.every((area) => area === null),
    ).length,
    /** Nothing was suggested for a task that needs an area. */
    missed: results.filter(
      ({ task, suggestion }) =>
        !task.areas.includes(null) &&
        suggestion !== 'unusable' &&
        suggestion.area === null,
    ).length,
    unusable: results.filter(({ suggestion }) => suggestion === 'unusable')
      .length,
    mostCommon: Math.max(0, ...counts.values()),
  };
}
