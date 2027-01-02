/** Prisma represents a date without a time as midnight UTC. */
export const toDatabaseDate = (date: string) => new Date(date);
export const fromDatabaseDate = (date: Date) => date.toISOString().slice(0, 10);
