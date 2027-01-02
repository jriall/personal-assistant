import type { Notification, Task } from '@personal-assistant/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { Linking } from 'react-native';
import { NotificationStack } from '@/components/notification-stack';
import { showFailure, showToast } from '@/lib/toast';

/** What the API has, and the requests that it has not answered yet. */
let mockSaved: Notification[];
let mockHoldLists: boolean;
let mockLists: (() => void)[];
let mockDismissals: { ids: string[]; finish: (isSaved: boolean) => void }[];
let mockAdditions: { id: string; finish: (isSaved: boolean) => void }[];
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
  addNotificationTask: async (id: string) => {
    const isSaved = await new Promise<boolean>((finish) =>
      mockAdditions.push({ id, finish }),
    );
    if (!isSaved) throw new Error('Broken');
    mockSaved = mockSaved.filter((saved) => saved.id !== id);
    return { title: 'Buy a gift for Ada' } as Task;
  },
}));
jest.mock('@/lib/toast', () => ({
  showFailure: jest.fn(),
  showToast: jest.fn(),
}));

const notification = (id: string): Notification => ({
  id,
  type: 'birthday_today',
  emoji: '🎂',
  text: `${id} turns 36 today`,
  taskTitle: null,
  link: null,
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

async function showSaved(...notifications: Notification[]) {
  mockSaved = notifications;
  await renderStack();
  await showsCards(...notifications.slice(0, 1).map(({ id }) => id));
}
const show = (...ids: string[]) => showSaved(...ids.map(notification));
async function showAll(...ids: string[]) {
  await show(...ids);
  await press(`${ids[0]} turns 36 today. Show all ${ids.length}`);
  await showsCards(...ids);
}

beforeEach(() => {
  mockHoldLists = false;
  mockLists = [];
  mockDismissals = [];
  mockAdditions = [];
  jest.mocked(showFailure).mockClear();
  jest.mocked(showToast).mockClear();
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

describe('with a task to add', () => {
  const ada: Notification = {
    ...notification('Ada'),
    taskTitle: 'Buy a gift for Ada',
    link: null,
  };
  const addTask = 'Add task: Buy a gift for Ada';

  it('adds the task, and says so once it is saved', async () => {
    await showSaved(ada, notification('Grace'));
    await press(addTask);
    await showsCards('Grace');
    await waitFor(() => expect(mockAdditions).toHaveLength(1));
    expect(mockAdditions[0]?.id).toBe('Ada');
    expect(showToast).not.toHaveBeenCalled();
    await act(async () => mockAdditions[0]?.finish(true));
    await settle();
    expect(showToast).toHaveBeenCalledWith({
      notice: { text: 'Added “Buy a gift for Ada” to your tasks' },
    });
    expect(cards()).toEqual(['Grace']);
    expect(mockDismissals).toHaveLength(0);
  });

  it('returns the card if the task cannot be added, and says why', async () => {
    await showSaved(ada);
    await press(addTask);
    await showsCards();
    await waitFor(() => expect(mockAdditions).toHaveLength(1));
    await act(async () => mockAdditions[0]?.finish(false));
    await showsCards('Ada');
    expect(showFailure).toHaveBeenCalledWith(
      { verb: 'create', item: 'task' },
      new Error('Broken'),
    );
  });

  it('cannot add it from a copy from before the app was opened', async () => {
    const midnight = new Date().setHours(0, 0, 0, 0);
    client.setQueryData(['notifications'], [ada], { updatedAt: midnight });
    mockSaved = [ada];
    mockHoldLists = true;
    await renderStack();
    await showsCards('Ada');
    expect(screen.queryByRole('button', { name: addTask })).toBeNull();
    await waitFor(() => expect(mockLists).toHaveLength(1));
    await act(async () => mockLists[0]?.());
    expect(
      await screen.findByRole('button', { name: addTask }),
    ).toBeOnTheScreen();
  });
});

describe('with a link', () => {
  const plants: Notification = {
    ...notification('Alan'),
    link: { label: 'Open Planta', url: 'https://example.com' },
  };
  const openURL = jest.spyOn(Linking, 'openURL');
  const pressLink = () =>
    fireEvent.press(screen.getByRole('link', { name: 'Open Planta' }));

  beforeEach(() => openURL.mockReset().mockResolvedValue());

  it('opens it, and dismisses the card', async () => {
    await showSaved(plants, notification('Grace'));
    await pressLink();
    expect(openURL).toHaveBeenCalledWith('https://example.com');
    await showsCards('Grace');
    await hasDismissals(1);
    expect(mockDismissals[0]?.ids).toEqual(['Alan']);
  });

  it('keeps the card if it cannot be opened, and says so', async () => {
    openURL.mockRejectedValue(new Error('No app'));
    await showSaved(plants);
    await pressLink();
    await waitFor(() =>
      expect(showFailure).toHaveBeenCalledWith(
        { verb: 'open', item: 'link' },
        new Error('No app'),
      ),
    );
    expect(cards()).toEqual(['Alan']);
    expect(mockDismissals).toHaveLength(0);
  });

  it('only opens secure addresses', async () => {
    const link = { label: 'Open Planta', url: 'other:app' };
    await showSaved({ ...plants, link });
    expect(screen.queryByRole('link')).toBeNull();
  });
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
