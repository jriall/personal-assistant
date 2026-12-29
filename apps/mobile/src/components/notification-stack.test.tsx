import type { Notification } from '@personal-assistant/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { NotificationStack } from '@/components/notification-stack';
import { showFailure } from '@/lib/toast';

/** What the API has, and the requests that it has not answered yet. */
let mockSaved: Notification[];
let mockHoldLists: boolean;
let mockLists: (() => void)[];
let mockDismissals: { ids: string[]; finish: (isSaved: boolean) => void }[];
jest.mock('@/lib/api', () => ({
  notificationsQuery: {
    queryKey: ['notifications'],
    // Holds what was saved when it was asked for, as a slow response would.
    queryFn: async () => {
      const response = mockSaved;
      if (mockHoldLists)
        await new Promise<void>((resolve) => mockLists.push(resolve));
      return response;
    },
  },
  dismissNotifications: async (ids: string[]) => {
    const isSaved = await new Promise<boolean>((finish) =>
      mockDismissals.push({ ids, finish }),
    );
    if (!isSaved) throw new Error('Broken');
    mockSaved = mockSaved.filter(({ id }) => !ids.includes(id));
  },
}));
jest.mock('@/lib/toast', () => ({ showFailure: jest.fn() }));

const notification = (id: string): Notification => ({
  id,
  type: 'birthday_today',
  emoji: '🎂',
  text: `${id} turns 36 today`,
  item: null,
  taskTitle: null,
  createdAt: '2027-05-03T00:02:00Z',
});

let client: QueryClient;
const cards = () =>
  screen
    .queryAllByText(/ turns 36 today$/)
    .map((card) => String(card.props.children).replace(' turns 36 today', ''));
const showsCards = (...ids: string[]) =>
  waitFor(() => expect(cards()).toEqual(ids));
const press = (name: string) =>
  fireEvent.press(screen.getByRole('button', { name }));
const dismiss = (id: string) => press(`Dismiss: ${id} turns 36 today`);
const hasDismissals = (count: number) =>
  waitFor(() => expect(mockDismissals).toHaveLength(count));
/** Long enough for anything that is going to happen to have happened. */
const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
const finish = (index: number, isSaved: boolean) =>
  act(async () => mockDismissals[index]?.finish(isSaved));
const refresh = () =>
  act(async () => {
    void client.refetchQueries({ queryKey: ['notifications'] });
  });

const renderStack = () =>
  render(
    <QueryClientProvider client={client}>
      <NotificationStack />
    </QueryClientProvider>,
  );

async function show(...ids: string[]) {
  mockSaved = ids.map(notification);
  await renderStack();
  await showsCards(...ids.slice(0, 1));
}
async function showAll(...ids: string[]) {
  await show(...ids);
  await press(`${ids[0]} turns 36 today. Show all ${ids.length}`);
  await showsCards(...ids);
}

beforeEach(() => {
  mockHoldLists = false;
  mockLists = [];
  mockDismissals = [];
  jest.mocked(showFailure).mockClear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => client.clear());

it('takes no space when there is nothing to show', async () => {
  await show();
  await settle();
  expect(screen.queryByLabelText('Alerts')).toBeNull();
});

it('shows one card without a way to expand it', async () => {
  await show('Ada');
  expect(screen.getByLabelText('Alerts')).toBeOnTheScreen();
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.queryAllByTestId('card-edge')).toHaveLength(0);
});

it('expands to show every card, and collapses again', async () => {
  await show('Ada', 'Grace', 'Alan', 'Mary');
  // The edges of two more cards, however many there are.
  expect(screen.getAllByTestId('card-edge')).toHaveLength(2);
  expect(screen.queryByText('Dismiss all')).toBeNull();
  await press('Ada turns 36 today. Show all 4');
  await showsCards('Ada', 'Grace', 'Alan', 'Mary');
  await press('Show less');
  await showsCards('Ada');
});

it('dismisses the top card while collapsed, without a message', async () => {
  await show('Ada', 'Grace', 'Alan');
  await dismiss('Ada');
  await showsCards('Grace');
  await hasDismissals(1);
  await finish(0, true);
  await settle();
  expect(cards()).toEqual(['Grace']);
  expect(showFailure).not.toHaveBeenCalled();
});

it('dismisses all of the cards on screen, and only those', async () => {
  await showAll('Ada', 'Grace');
  mockSaved = [notification('New'), ...mockSaved];
  await press('Dismiss all');
  await hasDismissals(1);
  expect(mockDismissals[0]?.ids).toEqual(['Ada', 'Grace']);
  await showsCards();
  await finish(0, true);
  await showsCards('New');
});

it('keeps cards away when dismissals overlap', async () => {
  await showAll('Ada', 'Grace', 'Alan');
  await dismiss('Ada');
  await showsCards('Grace', 'Alan');
  await dismiss('Grace');
  await showsCards('Alan');
  await hasDismissals(2);
  // The second is saved first, and then the list is loaded again with the first.
  await finish(1, true);
  await settle();
  expect(cards()).toEqual(['Alan']);
  await finish(0, true);
  await settle();
  expect(cards()).toEqual(['Alan']);
});

it('returns only the cards of a dismissal that fails, and says why', async () => {
  await showAll('Ada', 'Grace', 'Alan');
  await dismiss('Ada');
  await showsCards('Grace', 'Alan');
  await dismiss('Grace');
  await hasDismissals(2);
  await finish(1, true);
  await finish(0, false);
  await showsCards('Ada', 'Alan');
  expect(showFailure).toHaveBeenCalledTimes(1);
  expect(showFailure).toHaveBeenCalledWith(
    { verb: 'dismiss', item: 'notification' },
    new Error('Broken'),
  );
});

it.each(['before', 'during'])(
  'ignores a refresh that started %s a dismissal',
  async (moment) => {
    await showAll('Ada', 'Grace', 'Alan');
    mockHoldLists = true;
    if (moment === 'before') {
      await refresh();
      await waitFor(() => expect(mockLists).toHaveLength(1));
    }
    await dismiss('Ada');
    await showsCards('Grace', 'Alan');
    await hasDismissals(1);
    if (moment === 'during') {
      await refresh();
      await waitFor(() => expect(mockLists).toHaveLength(1));
    }
    await finish(0, true);
    // Another starts once it is saved.
    await waitFor(() => expect(mockLists).toHaveLength(2));
    await act(async () => mockLists[0]?.());
    await settle();
    expect(cards()).toEqual(['Grace', 'Alan']);
  },
);

it('collapses again once there is nothing to expand', async () => {
  await showAll('Ada', 'Grace');
  await press('Dismiss all');
  await hasDismissals(1);
  await finish(0, true);
  await settle();
  mockSaved = ['Alan', 'Mary'].map(notification);
  await refresh();
  await showsCards('Alan');
});

it('does not count what is left after a dismissal as just loaded', async () => {
  await show('Ada', 'Grace');
  const loadedAt = client.getQueryState(['notifications'])?.dataUpdatedAt;
  mockHoldLists = true;
  await dismiss('Ada');
  await hasDismissals(1);
  await finish(0, true);
  await showsCards('Grace');
  expect(client.getQueryState(['notifications'])?.dataUpdatedAt).toBe(loadedAt);
});

describe('with a copy that was already loaded', () => {
  const midnight = new Date().setHours(0, 0, 0, 0);
  async function showCopy(updatedAt: number) {
    client.setQueryData(
      ['notifications'],
      [notification('Ada'), notification('Grace')],
      { updatedAt },
    );
    mockSaved = [notification('Alan')];
    mockHoldLists = true;
    await renderStack();
    await waitFor(() => expect(mockLists).toHaveLength(1));
  }

  it('shows one from earlier today, which cannot be dismissed', async () => {
    await showCopy(midnight);
    await press('Ada turns 36 today. Show all 2');
    await showsCards('Ada', 'Grace');
    expect(screen.queryByRole('button', { name: /^Dismiss/ })).toBeNull();
    await act(async () => mockLists[0]?.());
    await showsCards('Alan');
    expect(screen.getByRole('button', { name: /^Dismiss/ })).toBeOnTheScreen();
  });

  it('never shows one from an earlier day, only what then loads', async () => {
    await showCopy(midnight - 1);
    await settle();
    expect(cards()).toEqual([]);
    await act(async () => mockLists[0]?.());
    await showsCards('Alan');
  });
});
