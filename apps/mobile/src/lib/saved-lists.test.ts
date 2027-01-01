import { createPersistOptions } from './saved-lists';

const mockUpdates: { updateId: string | null } = { updateId: null };
jest.mock('expo-updates', () => ({
  get updateId() {
    return mockUpdates.updateId;
  },
}));

it('discards what another build or update saved', () => {
  mockUpdates.updateId = 'first';
  const first = createPersistOptions().buster;
  mockUpdates.updateId = 'second';
  expect(createPersistOptions().buster).not.toBe(first);
});

it('keeps what the development app saved, which has no ID', () => {
  mockUpdates.updateId = null;
  const first = createPersistOptions().buster;
  expect(first).toBeTruthy();
  expect(createPersistOptions().buster).toBe(first);
});
