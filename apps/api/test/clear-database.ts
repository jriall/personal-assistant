import type { PrismaService } from '../src/prisma/prisma.service.js';

/** Tasks go first, because the database will not delete a user who has any. */
export async function clearDatabase(prisma: PrismaService) {
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();
}
