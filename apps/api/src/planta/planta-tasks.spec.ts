import { describe, expect, it } from 'vitest';
import { countTasks, plantSchema } from './planta-tasks.js';

const TODAY = '2027-07-10';

const at = (date: string) => ({ next: { date }, completed: null });
const count = (...actions: object[]) =>
  countTasks(
    actions.map((found) => plantSchema.parse({ actions: found })),
    TODAY,
  );

describe('countTasks', () => {
  it('tells today from before, and leaves out what is later', () => {
    expect(
      count(
        { watering: at('2027-07-10T00:00:00.000Z') },
        { watering: at('2027-07-09T00:00:00.000Z') },
        { watering: at('2026-12-31T00:00:00.000Z') },
        { watering: at('2027-07-11T00:00:00.000Z') },
      ),
    ).toEqual({ due: 1, overdue: 2 });
  });

  it('counts each kind of task of a plant, including those in lists', () => {
    const date = '2027-07-10T00:00:00.000Z';
    expect(
      count({
        watering: at(date),
        somethingNew: at(date),
        pruning: [{ technique: 'topping', ...at(date) }],
        customTasks: [at(date), at('2027-07-01T00:00:00.000Z')],
      }),
    ).toEqual({ due: 4, overdue: 1 });
  });

  it('copes with what is never due', () => {
    expect(
      count({ misting: { next: null }, cleaning: {}, customTasks: [] }, {}),
    ).toEqual({ due: 0, overdue: 0 });
    expect(countTasks([plantSchema.parse({})], TODAY)).toEqual({
      due: 0,
      overdue: 0,
    });
  });

  it('uses the day as it is written, whatever the time', () => {
    expect(count({ watering: at('2027-07-10T23:30:00.000Z') }).due).toBe(1);
  });
});
