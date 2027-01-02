import type { PrismaService } from '../src/prisma/prisma.service.js';

/** In this order, because the database will not delete anything still in use. */
export async function clearDatabase(prisma: PrismaService) {
  await prisma.event.deleteMany();
  await prisma.image.deleteMany();
  await prisma.cover.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.plantaConnection.deleteMany();
  await prisma.birthday.deleteMany();
  await prisma.habitDay.deleteMany();
  await prisma.habitPause.deleteMany();
  await prisma.habitTarget.deleteMany();
  await prisma.habit.deleteMany();
  await prisma.note.deleteMany();
  await prisma.bookCoverSearch.deleteMany();
  await prisma.book.deleteMany();
  await prisma.task.deleteMany();
  await prisma.recurringTask.deleteMany();
  await prisma.project.deleteMany();
  await prisma.area.deleteMany();
  await prisma.user.deleteMany();
  await prisma.usedIdToken.deleteMany();
  await prisma.oAuthRecord.deleteMany();
}
