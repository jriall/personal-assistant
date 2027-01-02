import { z } from 'zod';

/** When something is next due. Null for what is never due, such as misting. */
const task = z.object({
  next: z
    .object({
      // Planta's dates are whole days, written as midnight UTC, so the time says
      // nothing and must not be moved to another time zone.
      date: z
        .string()
        .regex(/^\d{4}-\d\d-\d\dT/)
        .transform((date) => date.slice(0, 'yyyy-mm-dd'.length)),
    })
    .nullish(),
});

/**
 * The parts of a plant that are used. Most kinds of task, such as watering, have
 * one entry. Pruning and the user's own tasks have a list.
 */
export const plantSchema = z.object({
  actions: z
    .record(z.string(), z.union([z.array(task), task]).nullish())
    .nullish(),
});
export type Plant = z.infer<typeof plantSchema>;

export interface PlantTasks {
  due: number;
  overdue: number;
}

/** How many tasks are due today, and how many were due before. */
export function countTasks(plants: Plant[], today: string): PlantTasks {
  const dates = plants
    .flatMap(({ actions }) => Object.values(actions ?? {}).flat())
    .flatMap((found) => found?.next?.date ?? []);
  return {
    due: dates.filter((date) => date === today).length,
    // Dates in this form are in order when compared as text.
    overdue: dates.filter((date) => date < today).length,
  };
}
