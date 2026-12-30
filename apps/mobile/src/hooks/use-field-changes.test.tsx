import type { Task } from '@personal-assistant/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { useLayoutEffect } from 'react';
import { Pressable, Text } from 'react-native';
import { update } from '@/lib/task-changes';
import { useFieldChanges } from './use-field-changes';
import { usePagedList } from './use-paged-list';

type Item = Pick<Task, 'id' | 'status'>;

jest.mock('@sentry/react-native', () => ({}));
let mockSaved: Item;
const mockLater = <Value,>(value: Value) =>
  new Promise<Value>((resolve) => setTimeout(() => resolve(value), 5));
jest.mock('@/lib/api', () => ({
  updateTask: (_: string, changes: Partial<Item>) => {
    mockSaved = { ...mockSaved, ...changes };
    return mockLater(mockSaved);
  },
}));

/** Every status that has been on screen, in order. */
const shown: string[] = [];

function Row({ item }: { item: Item }) {
  const { pending, change } = useFieldChanges<Item>((changes, property) =>
    update(item.id, changes, property),
  );
  const { status } = { ...item, ...pending };
  useLayoutEffect(() => {
    if (shown.at(-1) !== status) shown.push(status);
  });
  return (
    <Pressable
      role="button"
      onPress={() => change({ status: 'not_started' }, 'status')}
    >
      <Text>{status}</Text>
    </Pressable>
  );
}

function List() {
  const { data } = usePagedList({
    queryKey: ['tasks', 'pages'],
    list: () => mockLater({ items: [mockSaved], total: 1 }),
  });
  return data?.items.map((item) => <Row key={item.id} item={item} />);
}

it('never returns to the old value while a change is saved', async () => {
  mockSaved = { id: 'a1', status: 'in_progress' };
  const queryClient = new QueryClient();
  await render(
    <QueryClientProvider client={queryClient}>
      <List />
    </QueryClientProvider>,
  );
  await fireEvent.press(await screen.findByRole('button'));
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  await mockLater(null);
  await mockLater(null);
  queryClient.clear();
  expect(shown).toEqual(['in_progress', 'not_started']);
});
