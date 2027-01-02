// @vitest-environment jsdom
import type { Notification, Task } from '@personal-assistant/api-client';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  addNotificationTask,
  dismissNotifications,
  listNotifications,
} from '@/lib/api';
import { NotificationStack } from './notification-stack';
import { toast } from './ui/toast';

vi.mock('@/lib/api');

/** What the API has, and the requests that it has not answered yet. */
let saved: Notification[];
let holdLists: boolean;
let lists: (() => void)[];
let dismissals: { ids: string[]; finish: (isSaved: boolean) => void }[];
let root: Root;

const notification = (id: string): Notification => ({
  id,
  type: 'birthday_today',
  emoji: '🎂',
  text: `${id} turns 36 today`,
  taskTitle: id === 'Ada' ? 'Buy a gift for Ada' : null,
  link: null,
  createdAt: '2027-05-03T00:02:00Z',
});

/** Holds what was saved when it was asked for, as a slow response would. */
async function list() {
  const response = saved;
  if (holdLists) await new Promise<void>((resolve) => lists.push(resolve));
  return response;
}

async function dismissSaved(ids: string[]) {
  const isSaved = await new Promise<boolean>((finish) =>
    dismissals.push({ ids, finish }),
  );
  if (!isSaved) throw new Error('Broken');
  saved = saved.filter(({ id }) => !ids.includes(id));
}

const stack = () => document.querySelector('[aria-label=Alerts]');
const cards = () =>
  [...document.querySelectorAll('li p')].map((card) =>
    card.textContent.replace(' turns 36 today', ''),
  );
const button = (label: string) => {
  const found = [...document.querySelectorAll('button')].find(
    (element) =>
      (element.getAttribute('aria-label') ?? element.textContent) === label,
  );
  if (!found) throw new Error(`There is no button called ${label}`);
  return found;
};
const dismiss = (id: string) => button(`Dismiss: ${id} turns 36 today`).click();
const showsCards = (...ids: string[]) =>
  vi.waitFor(() => expect(cards()).toEqual(ids));
const hasDismissals = (count: number) =>
  vi.waitFor(() => expect(dismissals).toHaveLength(count));
/** Long enough for anything that is going to happen to have happened. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
const refresh = () => {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
};

async function show(...ids: string[]) {
  saved = ids.map(notification);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  root.render(
    <QueryClientProvider client={client}>
      <NotificationStack />
    </QueryClientProvider>,
  );
  if (ids[0]) await showsCards(ids[0]);
}
async function showAll(...ids: string[]) {
  await show(...ids);
  button(`Show all ${ids.length}`).click();
  await showsCards(...ids);
}

beforeEach(() => {
  holdLists = false;
  lists = [];
  dismissals = [];
  vi.mocked(listNotifications).mockImplementation(list);
  vi.mocked(dismissNotifications).mockImplementation(dismissSaved);
  vi.mocked(addNotificationTask).mockImplementation(async (id) => {
    await dismissSaved([id]);
    return {} as Task;
  });
  vi.spyOn(toast, 'add').mockReturnValue('toast');
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(() => {
  vi.useRealTimers();
  root.unmount();
  focusManager.setFocused(undefined);
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it('takes no space when there is nothing to show', async () => {
  await show();
  await settle();
  expect(stack()).toBeNull();
});

it('shows one card without a way to expand it', async () => {
  await show('Grace');
  expect(document.querySelectorAll('button')).toHaveLength(1);
});

it('only opens with movement when alerts arrive later', async () => {
  const opening = () => document.querySelector('.animate-expand');
  await show('Ada');
  expect(opening()).toBeNull();
  dismiss('Ada');
  await vi.waitFor(() => expect(stack()).toBeNull());
  await hasDismissals(1);
  dismissals[0]?.finish(true);
  await settle();
  saved = [notification('Grace')];
  refresh();
  await showsCards('Grace');
  expect(opening()).not.toBeNull();
});

it('expands to show every card, and collapses again', async () => {
  await show('Ada', 'Grace', 'Alan', 'Mary');
  // The edges of two more cards, however many there are.
  expect(document.querySelectorAll('section div[aria-hidden]')).toHaveLength(2);
  expect(() => button('Dismiss all')).toThrow();
  button('Show all 4').click();
  await showsCards('Ada', 'Grace', 'Alan', 'Mary');
  button('Show less').click();
  await showsCards('Ada');
});

it('dismisses the top card while collapsed, without a message', async () => {
  await show('Ada', 'Grace', 'Alan');
  dismiss('Ada');
  await showsCards('Grace');
  button('Show all 2');
  await hasDismissals(1);
  dismissals[0]?.finish(true);
  await settle();
  expect(cards()).toEqual(['Grace']);
  expect(toast.add).not.toHaveBeenCalled();
});

it('adds the suggested task, and says so once it is saved', async () => {
  await show('Ada', 'Grace');
  button('Add task: Buy a gift for Ada').click();
  await showsCards('Grace');
  expect(() => button('Add task: Buy a gift for Ada')).toThrow();
  await hasDismissals(1);
  expect(toast.add).not.toHaveBeenCalled();
  dismissals[0]?.finish(true);
  await vi.waitFor(() =>
    expect(toast.add).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ title: 'Task created successfully' }),
    ),
  );
  await settle();
  expect(cards()).toEqual(['Grace']);
  expect(dismissNotifications).not.toHaveBeenCalled();
});

it('dismisses the card when its link is opened', async () => {
  await show('Ada', 'Grace');
  expect(document.querySelector('li a')).toBeNull();
  saved = [
    {
      ...notification('Alan'),
      link: { label: 'Open Planta', url: 'https://example.com/' },
    },
  ];
  refresh();
  await showsCards('Alan');
  const link = document.querySelector<HTMLAnchorElement>('li a');
  expect(link?.textContent).toBe('Open Planta');
  expect(link?.href).toBe('https://example.com/');
  // The browser would otherwise try to leave the page.
  link?.addEventListener('click', (event) => event.preventDefault());
  link?.click();
  await hasDismissals(1);
  expect(dismissals[0]?.ids).toEqual(['Alan']);
});

it('has no link to anything but a secure address', async () => {
  await show('Ada');
  saved = [
    { ...notification('Alan'), link: { label: 'Open', url: 'other:app' } },
  ];
  refresh();
  await showsCards('Alan');
  expect(document.querySelector('li a')).toBeNull();
});

it('returns the card if its task cannot be added, and says why', async () => {
  await show('Ada');
  button('Add task: Buy a gift for Ada').click();
  await hasDismissals(1);
  await vi.waitFor(() => expect(cards()).toEqual([]));
  dismissals[0]?.finish(false);
  await showsCards('Ada');
  expect(toast.add).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ type: 'error', title: "Couldn't create task" }),
  );
});

it('dismisses all of the cards on screen, and only those', async () => {
  await showAll('Ada', 'Grace');
  saved = [notification('New'), ...saved];
  button('Dismiss all').click();
  await hasDismissals(1);
  expect(dismissals[0]?.ids).toEqual(['Ada', 'Grace']);
  expect(stack()).toBeNull();
  dismissals[0]?.finish(true);
  await showsCards('New');
});

it('keeps cards away when dismissals overlap', async () => {
  await showAll('Ada', 'Grace', 'Alan');
  dismiss('Ada');
  await showsCards('Grace', 'Alan');
  dismiss('Grace');
  await showsCards('Alan');
  await hasDismissals(2);
  // The second is saved first, and the first then loads the list again.
  dismissals[1]?.finish(true);
  await settle();
  expect(cards()).toEqual(['Alan']);
  dismissals[0]?.finish(true);
  await settle();
  expect(cards()).toEqual(['Alan']);
});

it('returns only the cards of a dismissal that fails, and says why', async () => {
  await showAll('Ada', 'Grace', 'Alan');
  dismiss('Ada');
  await showsCards('Grace', 'Alan');
  dismiss('Grace');
  await hasDismissals(2);
  dismissals[1]?.finish(true);
  dismissals[0]?.finish(false);
  await showsCards('Ada', 'Alan');
  expect(toast.add).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      type: 'error',
      title: "Couldn't dismiss notification",
    }),
  );
});

it.each(['before', 'during'])(
  'ignores a refresh that started %s a dismissal',
  async (moment) => {
    await showAll('Ada', 'Grace', 'Alan');
    holdLists = true;
    if (moment === 'before') {
      refresh();
      await vi.waitFor(() => expect(lists).toHaveLength(1));
    }
    dismiss('Ada');
    await showsCards('Grace', 'Alan');
    await hasDismissals(1);
    if (moment === 'during') {
      refresh();
      await vi.waitFor(() => expect(lists).toHaveLength(1));
    }
    const [finishOldList] = lists;
    dismissals[0]?.finish(true);
    // Another starts once it is saved.
    await vi.waitFor(() => expect(lists).toHaveLength(2));
    finishOldList?.();
    await settle();
    expect(cards()).toEqual(['Grace', 'Alan']);
  },
);

it('shows new notifications when the window regains focus', async () => {
  await show('Ada');
  saved = [notification('Grace'), ...saved];
  refresh();
  await showsCards('Grace');
  button('Show all 2');
});

it('collapses again once there is nothing to expand', async () => {
  await showAll('Ada', 'Grace');
  button('Dismiss all').click();
  await hasDismissals(1);
  dismissals[0]?.finish(true);
  await settle();
  saved = ['Alan', 'Mary'].map(notification);
  refresh();
  await showsCards('Alan');
});

it('hides what was loaded the day before, and loads it again', async () => {
  vi.useFakeTimers({
    toFake: ['Date', 'setInterval', 'clearInterval'],
    now: new Date(2027, 4, 3, 23, 59, 30),
  });
  await show('Ada');
  holdLists = true;
  saved = [notification('Grace')];
  vi.advanceTimersByTime(60_000);
  await vi.waitFor(() => expect(stack()).toBeNull());
  await vi.waitFor(() => expect(lists).toHaveLength(1));
  lists[0]?.();
  await showsCards('Grace');
});
