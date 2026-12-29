import { addNotice, hideToast, showToast, useToast } from './toast';

// Reads it without a component.
jest.mock('react', () => ({
  useSyncExternalStore: (_: unknown, get: () => unknown) => get(),
}));

const notice = { text: 'Next: 27 Feb' };

it('adds a notice to what the same change showed', () => {
  const undo = {
    change: { verb: 'update', item: 'task' } as const,
    run: jest.fn(),
  };
  addNotice(showToast({ undo }), notice);
  expect(useToast()).toEqual({ undo, notice });
  addNotice(hideToast(), notice);
  expect(useToast()).toEqual({ notice });
});

it('drops a notice that arrives after another change', () => {
  const earlier = hideToast();
  hideToast();
  addNotice(earlier, notice);
  expect(useToast()).toBeNull();
});
