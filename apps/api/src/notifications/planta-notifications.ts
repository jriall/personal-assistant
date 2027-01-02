import { z } from 'zod';
import { defineNotification } from './notification-type.js';

/** Opens the Planta app on a phone that has it, and its website elsewhere. */
const PLANTA_LINK = 'https://link.getplanta.com';

const Facts = z.object({
  /** The day that they were counted, as YYYY-MM-DD. */
  date: z.iso.date(),
  due: z.int(),
  overdue: z.int(),
});

const countTasks = (count: number) =>
  `${count} ${count === 1 ? 'task' : 'tasks'}`;

export function describePlants({
  due,
  overdue,
}: Pick<z.infer<typeof Facts>, 'due' | 'overdue'>): string {
  const counts =
    due === 0
      ? `${countTasks(overdue)} overdue`
      : `${countTasks(due)} due today${overdue > 0 ? ` and ${overdue} overdue` : ''}`;
  return `Time to look after the plants: ${counts}`;
}

/** Once a day, from what `PlantaService` counted. */
export const plantsDue = defineNotification({
  type: 'plants_due',
  facts: Facts,
  async find(db, userId, today) {
    const connection = await db.plantaConnection.findFirst({
      where: { userId, countedOn: new Date(today) },
    });
    if (!connection) return [];
    const { dueCount: due, overdueCount: overdue } = connection;
    if (due + overdue === 0) return [];
    return [
      { key: `plants_due:${today}`, data: { date: today, due, overdue } },
    ];
  },
  isCurrent: ({ date }, today) => date === today,
  describe: (facts) => ({
    emoji: '🪴',
    text: describePlants(facts),
    link: { label: 'Open Planta', url: PLANTA_LINK },
  }),
});

/** Once each time that Planta stops accepting the connection. */
export const plantaRejected = defineNotification({
  type: 'planta_rejected',
  facts: z.object({}),
  async find(db, userId) {
    const connection = await db.plantaConnection.findFirst({
      where: { userId, rejectedAt: { not: null } },
    });
    if (!connection) return [];
    const connectedAt = connection.connectedAt.toISOString();
    return [{ key: `planta_rejected:${connectedAt}`, data: {} }];
  },
  describe: () => ({ emoji: '🪴', text: 'Planta needs connecting again' }),
});
