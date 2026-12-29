import { expect, it } from 'vitest';
import { z } from 'zod';
import { defineNotification } from './notification-type.js';

it('gives `describe` only what its schema allows', () => {
  const { describe } = defineNotification({
    type: 'test',
    facts: z.object({ name: z.string() }),
    find: async () => [{ key: 'test:1', data: { name: 'Ada' } }],
    describe: ({ name }) => ({ emoji: '🎂', text: name }),
  });
  expect(describe({ name: 'Ada' }, '2027-05-03').text).toBe('Ada');
  expect(() => describe({ name: 1 }, '2027-05-03')).toThrow();
});

it('does not compile if `find` returns something else', () => {
  defineNotification({
    type: 'test',
    facts: z.object({ name: z.string() }),
    // @ts-expect-error The schema needs a name.
    find: async () => [{ key: 'test:1', data: { title: 'Ada' } }],
    describe: ({ name }) => ({ emoji: '🎂', text: name }),
  });
});
