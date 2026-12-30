import { Prisma } from '../generated/prisma/client.js';

/** Whether saving failed because an ID, or another unique value, is used. */
export const isDuplicate = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';
