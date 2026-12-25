import { ConfigService } from '@nestjs/config';
import { afterAll, beforeEach, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';

const prisma = new PrismaService(new ConfigService());

beforeEach(() => prisma.user.deleteMany());
afterAll(() => prisma.$disconnect());

it('stores a user and enforces a unique email', async () => {
  const email = 'owner@example.com';
  const user = await prisma.user.create({ data: { email } });

  expect(await prisma.user.findUnique({ where: { email } })).toEqual(user);
  await expect(prisma.user.create({ data: { email } })).rejects.toMatchObject({
    code: 'P2002',
  });
});
