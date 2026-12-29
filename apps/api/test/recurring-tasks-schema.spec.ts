import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Prisma } from '../src/generated/prisma/client.js';
import { recurringTaskCreatedEvent } from '../src/recurring-tasks/recurring-task-events.js';
import { taskCreatedEvent } from '../src/tasks/task-events.js';
import { useSignedInApp } from './signed-in-app.js';

const app = useSignedInApp();

const date = new Date('2027-01-27');
const time = new Date('2027-01-28T09:30:00.120Z');

let recurringTaskId: string;

beforeEach(async () => {
  const { id } = await app.prisma.recurringTask.create({
    data: {
      userId: app.ownerId,
      title: 'Water the plants 🌱',
      description: 'All of them',
      priority: 'high',
      repeatFrom: 'schedule',
      repeatEvery: 3,
      repeatUnit: 'month',
      startsOn: date,
      pausedAt: time,
      archivedAt: time,
    },
  });
  recurringTaskId = id;
});

const first = () => ({ recurringTaskId, occurrence: 1, scheduledOn: date });
const finished = {
  status: 'done' as const,
  completedAt: time,
  finishedOn: date,
};

const add = (
  fields: Omit<Prisma.TaskUncheckedCreateInput, 'userId' | 'title'>,
) =>
  app.prisma.task.create({
    data: { userId: app.ownerId, title: 'Water the plants', ...fields },
  });

describe('the database accepts', () => {
  it('a history, one open occurrence and hidden ones', async () => {
    await add({ ...first(), ...finished, archivedAt: time });
    await add({ ...first(), occurrence: 2 });
    await add({ ...first(), occurrence: 3, withdrawnAt: time });
    await add({ ...first(), occurrence: 4, withdrawnAt: time });
  });
});

describe('the database refuses', () => {
  const cases: [string, () => Parameters<typeof add>[0], string][] = [
    [
      'an occurrence without a number',
      () => ({ recurringTaskId, scheduledOn: date }),
      'tasks_whole_occurrence',
    ],
    [
      'a scheduled date on an ordinary task',
      () => ({ scheduledOn: date }),
      'tasks_whole_occurrence',
    ],
    [
      'an occurrence numbered 0',
      () => ({ ...first(), occurrence: 0 }),
      'tasks_occurrence_from_1',
    ],
    [
      'a finished occurrence without the day',
      () => ({ ...first(), status: 'done', completedAt: time }),
      'tasks_finished_on_matches_completed_at',
    ],
    [
      'an unfinished occurrence with the day',
      () => ({ ...first(), finishedOn: date }),
      'tasks_finished_on_matches_completed_at',
    ],
    [
      'an ordinary task with the day',
      () => finished,
      'tasks_finished_on_matches_completed_at',
    ],
    [
      'a hidden ordinary task',
      () => ({ withdrawnAt: time }),
      'tasks_withdrawn_only_if_unfinished',
    ],
    [
      'a hidden finished occurrence',
      () => ({ ...first(), ...finished, withdrawnAt: time }),
      'tasks_withdrawn_only_if_unfinished',
    ],
    [
      'an archived open occurrence',
      () => ({ ...first(), archivedAt: time }),
      'tasks_archived_occurrence_is_finished',
    ],
  ];

  it.each(cases)('%s', async (_, fields, constraint) => {
    await expect(add(fields())).rejects.toThrow(constraint);
  });

  it('the same occurrence twice, or two that are open', async () => {
    await add({ ...first(), withdrawnAt: time });
    await expect(add(first())).rejects.toMatchObject({ code: 'P2002' });
    await add({ ...first(), occurrence: 2 });
    await expect(add({ ...first(), occurrence: 3 })).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it.each([0, 366])('repeating every %i', async (repeatEvery) => {
    const change = app.prisma.recurringTask.update({
      where: { id: recurringTaskId },
      data: { repeatEvery },
    });
    await expect(change).rejects.toThrow('repeat_every_in_range');
  });

  it('deleting a recurring task that has occurrences', async () => {
    await add(first());
    const where = { id: recurringTaskId };
    await expect(app.prisma.recurringTask.delete({ where })).rejects.toThrow();
  });
});

describe('events', () => {
  const findState = async (id: string) => {
    const [row] = await app.prisma.$queryRaw<{ state: unknown }[]>`
      SELECT state FROM item_states WHERE item_id = ${id}::uuid`;
    return row?.state;
  };
  const toJson = (value: unknown) =>
    JSON.parse(JSON.stringify(value)) as unknown;

  it('say the same about a recurring task as the database', async () => {
    const recurring = await app.prisma.recurringTask.findUniqueOrThrow({
      where: { id: recurringTaskId },
    });
    const { state } = recurringTaskCreatedEvent(recurring).data;
    expect(toJson(state)).toEqual(await findState(recurring.id));
    expect(state).toMatchObject({ titleLength: 19, startsOn: '2027-01-27' });
  });

  it.each([
    ['finished', finished],
    ['hidden', { withdrawnAt: time }],
  ])('say the same about a %s occurrence', async (_, fields) => {
    const task = await add({ ...first(), ...fields });
    const { state } = taskCreatedEvent(task).data;
    expect(toJson(state)).toEqual(await findState(task.id));
    expect(state).toMatchObject({ recurringTaskId, occurrence: 1 });
  });
});

afterEach(async () => {
  await app.prisma.task.deleteMany({ where: { recurringTaskId } });
});
