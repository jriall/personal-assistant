import type {
  Area,
  Birthday,
  Book,
  BookMatch,
  ChooseCover,
  Calendar,
  Cover,
  CoverChoices,
  Habit,
  HabitDay,
  Note,
  Notification,
  Project,
  RecurringTask,
  SearchResult,
  SuggestArea,
  Task,
} from '@personal-assistant/api-client';
import {
  formatToday,
  fromDate,
  today,
  weekOf,
} from '@personal-assistant/shared';
import { captureException } from '@sentry/react-native';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Image as Picture } from 'expo-image';
import { getDocumentAsync } from 'expo-document-picker';
import { ImageManipulator } from 'expo-image-manipulator';
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from 'expo-image-picker';
import {
  getForegroundPermissionsAsync,
  type LocationPermissionResponse,
} from 'expo-location';
import { performAndroidHapticsAsync } from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import type { VideoPlayer } from 'expo-video';
import {
  AccessibilityInfo,
  AppState,
  Dimensions,
  StyleSheet,
} from 'react-native';
import {
  fireGestureHandler,
  getByGestureTestId,
} from 'react-native-gesture-handler/jest-utils';
import * as Reanimated from 'react-native-reanimated';
import Constants from 'expo-constants';
import Account from '@/app/account';
import RootLayout from '@/app/_layout';
import TabsLayout from '@/app/(tabs)/_layout';
import Areas from '@/app/areas/index';
import Books from '@/app/(tabs)/books';
import Habits from '@/app/(tabs)/habits';
import Home from '@/app/(tabs)/index';
import Notes from '@/app/(tabs)/notes';
import Tasks from '@/app/(tabs)/tasks';
import Projects from '@/app/projects/index';
import NewArea from '@/app/areas/new';
import OpenArea from '@/app/areas/[id]';
import Birthdays from '@/app/birthdays/index';
import NewBirthday from '@/app/birthdays/new';
import OpenBirthday from '@/app/birthdays/[id]';
import EditHabit from '@/app/habits/[id]/edit';
import OpenHabit from '@/app/habits/[id]/index';
import NewHabit from '@/app/habits/new';
import HabitDayAmount from '@/app/habits/[id]/days/[date]';
import NewBook from '@/app/books/new';
import OpenBook from '@/app/books/[id]';
import NewNote from '@/app/notes/new';
import OpenNote from '@/app/notes/[id]';
import NewProject from '@/app/projects/new';
import OpenProject from '@/app/projects/[id]';
import NewTask from '@/app/tasks/new';
import OpenTask from '@/app/tasks/[id]';
import RepeatTask from '@/app/tasks/[id]/repeat';
import OpenRecurring from '@/app/recurring-tasks/[id]/index';
import EditRecurring from '@/app/recurring-tasks/[id]/edit';
import Search from '@/app/search';
import SignIn from '@/app/sign-in';
import { placeOf } from '@/lib/grow';
import { requestIdToken } from '@/lib/google-sign-in';
import { endSession, startSession } from '@/lib/session';
import { forgetWaitingTasks, getWaitingTasks } from '@/lib/waiting-tasks';

// The whole app, with only Google, Sentry, the network, storage and what is
// built into Android replaced.
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn() }));
jest.mock('@/lib/google-sign-in', () => ({ requestIdToken: jest.fn() }));
jest.mock('react-native-enriched-markdown', () =>
  jest.requireActual('react-native-enriched-markdown/jest'),
);
jest.mock('@/global.css', () => ({}));
jest.mock('@/lib/api-url', () => ({ getApiUrl: () => 'http://api.test' }));
jest.mock('expo-secure-store', () => ({
  getItem: jest.fn(() => null),
  setItem: jest.fn(),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));
let mockSaved: string | null = null;
/** Files other than the saved lists that have been deleted. */
const mockDeleted: string[] = [];
/** Attachments that were downloaded, and those shown in another app. */
const mockDownload = jest.fn<Promise<void>, [string, string, object]>();
const mockPreview = jest.fn<void, [string, string]>();
let mockCanPreview = true;
/** The files of new tasks that have not been sent. */
const mockWaiting = new Map<string, string>();
jest.mock('expo-file-system', () => {
  class Directory {
    exists = true;
    path: string[];
    constructor(...path: string[]) {
      this.path = path;
    }
    create = () => undefined;
    list = () => [...mockWaiting.keys()].map((name) => new File(this, name));
    delete = () => mockDeleted.push(this.path.join('/'));
  }
  class File {
    path: (string | Directory)[];
    constructor(...path: (string | Directory)[]) {
      this.path = path;
    }
    /** The saved lists are in a folder, and images have a single address. */
    isLists = () => this.path.length > 1;
    static async downloadFileAsync(url: string, file: File, options: object) {
      await mockDownload(url, file.address, options);
      return file;
    }
    get address() {
      return this.path
        .flatMap((part) => (part instanceof Directory ? part.path : part))
        .join('/');
    }
    canPreview = async () => mockCanPreview;
    preview = async ({ mimeType }: { mimeType: string }) =>
      mockPreview(this.address, mimeType);
    get waitingName() {
      const [folder] = this.path;
      return folder instanceof Directory && folder.path[0] === 'document'
        ? String(this.path[1])
        : null;
    }
    get name() {
      return String(this.path.at(-1));
    }
    get exists() {
      if (this.waitingName) return mockWaiting.has(this.waitingName);
      return !this.isLists() || mockSaved !== null;
    }
    textSync = () =>
      this.waitingName ? mockWaiting.get(this.waitingName) : mockSaved;
    write = (text: string) => (mockSaved = text);
    writeSync = (text: string) => mockWaiting.set(this.waitingName ?? '', text);
    delete = () => {
      if (this.waitingName) mockWaiting.delete(this.waitingName);
      else if (this.isLists()) mockSaved = null;
      else mockDeleted.push(this.path.join('/'));
    };
  }
  return { Paths: { cache: 'cache', document: 'document' }, Directory, File };
});
// Jest has no second thread, which the gesture library would set up.
jest.mock('react-native-worklets', () => ({
  ...jest.requireActual<object>('react-native-worklets'),
  getUIRuntimeHolder: () => ({}),
}));
// Tests have no real layout.
jest.mock('@/lib/grow', () => ({
  ...jest.requireActual<object>('@/lib/grow'),
  placeOf: jest.fn(),
}));
jest.mock('expo-image', () => ({
  Image: Object.assign(
    jest.requireActual<typeof import('react-native')>('react-native').View,
    {
      clearDiskCache: jest.fn(() => Promise.resolve(true)),
      getCachePathAsync: jest.fn(async () => null),
      clearMemoryCache: jest.fn(() => Promise.resolve(true)),
    },
  ),
}));
// The real view does not pass on its player, and the player here is Expo's own
// stand-in.
jest.mock('expo-video', () => ({
  useVideoPlayer:
    jest.requireActual<typeof import('expo-video')>('expo-video')
      .useVideoPlayer,
  VideoView: 'VideoView',
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg', WEBP: 'webp' },
  ImageManipulator: { manipulate: jest.fn() },
}));
jest.mock('expo-haptics', () => ({
  AndroidHaptics: { Confirm: 'confirm' },
  performAndroidHapticsAsync: jest.fn(async () => undefined),
}));
// Turning them on has tests of its own.
type Listener<T> = (value: T) => void;
const mockTapListeners = new Set<Listener<{ screen?: string } | null>>();
let mockTapped: { screen?: string } | null = null;
let mockAddressListener: Listener<{ data: string }> | undefined;
jest.mock('expo-notifications', () => {
  const { useSyncExternalStore } =
    jest.requireActual<typeof import('react')>('react');
  let last: object | null = null;
  let lastData: object | null = null;
  const subscribe = (listener: () => void) => {
    mockTapListeners.add(listener);
    return () => mockTapListeners.delete(listener);
  };
  return {
    dismissAllNotificationsAsync: jest.fn(async () => undefined),
    getDevicePushTokenAsync: jest.fn(async () => ({ data: 'address-1' })),
    addPushTokenListener: (listener: Listener<{ data: string }>) => {
      mockAddressListener = listener;
      return { remove: () => (mockAddressListener = undefined) };
    },
    clearLastNotificationResponse: () => mockTap(null),
    useLastNotificationResponse: () =>
      useSyncExternalStore(subscribe, () => {
        if (mockTapped !== lastData) {
          lastData = mockTapped;
          last = mockTapped && {
            notification: { request: { content: { data: mockTapped } } },
          };
        }
        return last;
      }),
  };
});
function mockTap(data: { screen?: string } | null) {
  mockTapped = data;
  for (const listener of mockTapListeners) listener(data);
}
let mockImageCount = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: () => `image-${++mockImageCount}`,
}));
// Asking for the location has tests of its own.
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  // The centre of Paris.
  getLastKnownPositionAsync: async () => ({
    coords: { latitude: 48.8567, longitude: 2.3508 },
  }),
}));
let mockIsConnected = true;
type NetworkListener = (state: { isConnected: boolean }) => void;
const mockNetworkListeners = new Set<NetworkListener>();
jest.mock('expo-network', () => ({
  useNetworkState: () => ({ isConnected: mockIsConnected }),
  addNetworkStateListener: (listener: NetworkListener) => {
    mockNetworkListeners.add(listener);
    return { remove: () => mockNetworkListeners.delete(listener) };
  },
}));
// The API client keeps the `fetch` that exists when it loads.
jest.mock('@personal-assistant/api-client', () => {
  const actual = jest.requireActual<
    typeof import('@personal-assistant/api-client')
  >('@personal-assistant/api-client');
  return {
    createApiClient: (options: object) =>
      actual.createApiClient({
        ...options,
        fetch: (request) => mockApi(request),
      }),
  };
});

const mockApi = jest.fn<Promise<Response>, [Request]>();
/** What was sent to create each book. */
const createdBodies: object[] = [];
const reply = (status: number, body?: object) =>
  new Response(body && JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': body ? '1' : '0',
    },
  });
/** Answers with the page of a list that was asked for, or all of it. */
function replyPage(items: object[], searchParams: URLSearchParams) {
  const offset = Number(searchParams.get('offset') ?? 0);
  const limit = Number(searchParams.get('limit') ?? items.length);
  return reply(200, {
    items: items.slice(offset, offset + limit),
    total: items.length,
  });
}
/** Whether a list was asked for tasks with this status, or with any. */
const hasStatus = (searchParams: URLSearchParams, { status }: Task) => {
  const wanted = searchParams.getAll('status');
  return wanted.length === 0 || wanted.includes(status);
};
const signInButton = () =>
  screen.findByRole('button', { name: 'Sign in with Google' });

const task: Task = {
  id: 'a1',
  title: 'Buy milk',
  description: null,
  action: 'next',
  status: 'in_progress',
  priority: null,
  dueDate: null,
  projectId: null,
  areaId: null,
  images: [],
  attachments: [],
  completedAt: null,
  finishedOn: null,
  recurrence: null,
  archivedAt: null,
  createdAt: '2026-07-01T09:00:00.000Z',
  updatedAt: '2026-07-01T09:00:00.000Z',
};

const time = '2026-07-01T09:00:00.000Z';
const common = {
  images: [],
  attachments: [],
  archivedAt: null,
  createdAt: time,
  updatedAt: time,
};
const home: Area = {
  id: 'r1',
  name: 'Home',
  description: null,
  cover: null,
  ...common,
};
const house: Project = {
  id: 'p1',
  name: 'House',
  description: null,
  status: 'not_started',
  dueDate: null,
  areaId: 'r1',
  cover: null,
  ...common,
};
const dune: Book = {
  id: 'k1',
  title: 'Dune',
  author: null,
  description: null,
  status: 'reading',
  rating: null,
  startDate: null,
  finishDate: null,
  areaIds: [],
  cover: null,
  ...common,
};

const paint: Note = {
  id: 'n1',
  title: 'Paint colours',
  description: null,
  projectId: null,
  areaId: null,
  cover: null,
  ...common,
};

const ada: Birthday = {
  id: 'd1',
  name: 'Ada',
  day: 3,
  month: 7,
  year: 1990,
  // Far enough away not to depend on the time that the test runs.
  nextDate: '2999-07-03',
  nextAge: 1009,
  archivedAt: null,
  createdAt: time,
  updatedAt: time,
};

const adaTurns: Notification = {
  id: 'e1',
  type: 'birthday_today',
  emoji: '🎂',
  text: 'Ada turns 36 today',
  taskTitle: null,
  link: null,
  createdAt: time,
};

/** Off, unless a test turns it on. */
let calendar: Calendar;
/** What the API answers about the morning briefing. */
let answerBriefing: () => Promise<Response>;
beforeEach(() => {
  calendar = { status: 'off', events: [] };
  answerBriefing = async () => reply(200, { text: null });
});

type Items = {
  projects?: Project[];
  areas?: Area[];
  tasks?: Task[];
  books?: Book[];
  notes?: Note[];
  birthdays?: Birthday[];
  notifications?: Notification[];
};

/** Answers like the API, keeping changes to these items. */
function serve({
  projects = [],
  areas = [],
  tasks = [],
  books = [],
  notes = [],
  birthdays = [],
  notifications = [],
}: Items) {
  const isIn = (view: string | null, item: { archivedAt: string | null }) =>
    !view || (view === 'archived') === (item.archivedAt !== null);
  mockApi.mockImplementation(async (request) => {
    const { pathname, searchParams } = new URL(request.url);
    const [, collection, id, step] = pathname.split('/');
    if (collection === 'calendar') return reply(200, calendar);
    if (collection === 'morning-briefing') return answerBriefing();
    if (collection === 'notifications') {
      if (request.method === 'GET') return reply(200, { items: notifications });
      const { ids } = (await request.json()) as { ids: string[] };
      notifications = notifications.filter((item) => !ids.includes(item.id));
      return reply(204);
    }
    if (collection === 'books' && !id && request.method === 'POST') {
      const body = (await request.json()) as Book;
      createdBodies.push(body);
      const created = { ...dune, ...body, id: 'k9' };
      books.push(created);
      return reply(201, created);
    }
    if (collection === 'projects' && !id && request.method === 'POST') {
      const created = { ...house, ...((await request.json()) as Project) };
      projects.push({ ...created, id: 'p9' });
      return reply(201, { ...created, id: 'p9' });
    }
    if (collection === 'areas' && !id && request.method === 'POST') {
      const created = { ...home, ...((await request.json()) as Area) };
      areas.push({ ...created, id: 'r9' });
      return reply(201, { ...created, id: 'r9' });
    }
    if (collection === 'notes' && !id && request.method === 'POST') {
      const created = { ...paint, ...((await request.json()) as Note) };
      notes.push({ ...created, id: 'n9' });
      return reply(201, { ...created, id: 'n9' });
    }
    if (collection === 'birthdays' && !id && request.method === 'POST') {
      const created = { ...ada, ...((await request.json()) as Birthday) };
      birthdays.push({ ...created, id: 'd9' });
      return reply(201, { ...created, id: 'd9' });
    }
    const items: (Project | Area | Task | Book | Note | Birthday)[] =
      { projects, areas, tasks, books, notes, birthdays }[collection ?? ''] ??
      [];
    const found = items.find((item) => item.id === id);
    if (found) {
      if (step) found.archivedAt = step === 'archive' ? time : null;
      else if (request.method === 'PATCH') {
        Object.assign(found, await request.json());
      }
      return reply(200, found);
    }
    const view = searchParams.get('view');
    return replyPage(
      items.filter(
        (item) =>
          isIn(view, item) &&
          (collection !== 'tasks' || hasStatus(searchParams, item as Task)) &&
          (!('rating' in item) ||
            [null, 'active', 'archived', item.status].includes(view)) &&
          (['projectId', 'areaId'] as const).every((key) => {
            const wanted = searchParams.get(key);
            if (!wanted) return true;
            if (wanted === 'none') return (item as Note)[key] === null;
            if ('areaIds' in item) return item.areaIds.includes(wanted);
            return key in item && (item as Task)[key] === wanted;
          }),
      ),
      searchParams,
    );
  });
}

const owner = { id: 'u1', email: 'owner@example.com', name: 'Test Owner' };

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return fromDate(date);
};

/** What the API suggests for every new task, and what it was asked. */
let suggestedAreaId: string | null = null;
const suggestionsAsked: SuggestArea[] = [];

/** Answers like the API, keeping changes to these tasks. */
function serveTasks(...tasks: Task[]) {
  const isIn = (view: string | null) => (item: Task) =>
    view === 'archived'
      ? item.archivedAt !== null
      : view === 'done_today'
        ? item.archivedAt === null && item.status === 'done'
        : view === 'due_soon'
          ? item.archivedAt === null &&
            item.completedAt === null &&
            item.dueDate !== null &&
            item.dueDate <= inDays(7)
          : item.archivedAt === null &&
            (view === 'active' ||
              (view === 'completed'
                ? item.completedAt !== null
                : item.completedAt === null && item.action === view));

  mockApi.mockImplementation(async (request) => {
    const { pathname, searchParams } = new URL(request.url);
    const [, collection, id, step] = pathname.split('/');
    if (pathname === '/auth/me') return reply(200, owner);
    if (collection === 'calendar') return reply(200, calendar);
    if (collection === 'morning-briefing') return answerBriefing();
    if (collection === 'area-suggestions') {
      suggestionsAsked.push((await request.json()) as SuggestArea);
      return reply(200, { areaId: suggestedAreaId });
    }
    if (collection === 'projects') {
      return reply(200, { items: [house], total: 1 });
    }
    if (collection === 'areas') {
      return reply(200, { items: [home], total: 1 });
    }
    if (
      [
        'books',
        'notes',
        'birthdays',
        'habits',
        'recurring-tasks',
        'notifications',
      ].includes(collection ?? '')
    ) {
      return reply(200, { items: [], total: 0 });
    }
    if (request.method === 'POST' && !id) {
      const body = (await request.json()) as Task;
      createdBodies.push(body);
      const created = { ...task, ...body };
      const existing = tasks.find((item) => item.id === created.id);
      if (existing) return reply(201, existing);
      tasks.push(created);
      return reply(201, created);
    }
    const found = tasks.find((item) => item.id === id);
    if (id && !found) return reply(404, { message: 'Task not found' });
    if (!found) {
      const matches = (item: Task) =>
        (['projectId', 'areaId'] as const).every(
          (key) =>
            !searchParams.has(key) || item[key] === searchParams.get(key),
        );
      return replyPage(
        tasks
          .filter(isIn(searchParams.get('view')))
          .filter(matches)
          .filter((item) => hasStatus(searchParams, item)),
        searchParams,
      );
    }
    if (step) found.archivedAt = step === 'archive' ? time : null;
    else if (request.method === 'PATCH') {
      Object.assign(found, await request.json());
      found.completedAt = found.status === 'done' ? time : null;
    }
    return reply(200, found);
  });
}

const openView = async (name: string) =>
  fireEvent.press(await screen.findByRole('tab', { name }));
const press = async (name: string | RegExp) =>
  fireEvent.press(await screen.findByRole('button', { name }));
const tabs = ['Home', 'Tasks', 'Notes', 'Books', 'Habits'];
/** Opens a tab, or a page from the menu, which only the tabs have. */
async function openPage(name: string) {
  if (tabs.includes(name)) return openView(name);
  await press('Menu');
  await press(name);
}
const circle = (title: string) =>
  screen.findByRole('checkbox', { name: `Done: ${title}` });

/** Most tests start on the tasks, because the homepage has its own. */
const openApp = (initialUrl = '/tasks') =>
  renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': Home,
      '(tabs)/tasks': Tasks,
      '(tabs)/notes': Notes,
      '(tabs)/books': Books,
      '(tabs)/habits': Habits,
      account: Account,
      search: Search,
      'tasks/new': NewTask,
      'tasks/[id]': OpenTask,
      'tasks/[id]/repeat': RepeatTask,
      'recurring-tasks/[id]/index': OpenRecurring,
      'recurring-tasks/[id]/edit': EditRecurring,
      'projects/index': Projects,
      'projects/new': NewProject,
      'projects/[id]': OpenProject,
      'areas/index': Areas,
      'areas/new': NewArea,
      'areas/[id]': OpenArea,
      'notes/new': NewNote,
      'notes/[id]': OpenNote,
      'birthdays/index': Birthdays,
      'birthdays/new': NewBirthday,
      'birthdays/[id]': OpenBirthday,
      'habits/new': NewHabit,
      'habits/[id]/index': OpenHabit,
      'habits/[id]/edit': EditHabit,
      'habits/[id]/days/[date]': HabitDayAmount,
      'books/new': NewBook,
      'books/[id]': OpenBook,
      'sign-in': SignIn,
    },
    { initialUrl },
  );

beforeEach(() => {
  jest.mocked(getForegroundPermissionsAsync).mockResolvedValue({
    granted: false,
    canAskAgain: true,
  } as LocationPermissionResponse);
  jest
    .spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis')
    .mockImplementation(async (duration) => duration);
});

afterEach(async () => {
  await act(() => {
    endSession();
    forgetWaitingTasks(getWaitingTasks().map(({ task }) => task.id));
  });
  mockApi.mockReset();
  mockSaved = null;
  createdBodies.length = 0;
  mockDeleted.length = 0;
  mockImageCount = 0;
  suggestedAreaId = null;
  suggestionsAsked.length = 0;
  mockIsConnected = true;
  jest.mocked(captureException).mockClear();
  jest.mocked(performAndroidHapticsAsync).mockClear();
  jest.mocked(SecureStore.setItem).mockClear();
  jest.mocked(SecureStore.deleteItemAsync).mockClear();
});

it('signs in with Google and sends the token with later requests', async () => {
  jest.mocked(requestIdToken).mockResolvedValue('id-token');
  serveTasks({ ...task, dueDate: today() });
  mockApi.mockResolvedValueOnce(reply(201, { token: 'session' }));
  await openApp();
  await fireEvent.press(await signInButton());

  expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
  const [exchange, list] = mockApi.mock.calls.map(([request]) => request);
  expect(await exchange?.json()).toEqual({
    idToken: 'id-token',
    deviceName: expect.any(String) as string,
  });
  expect(list?.headers.get('Authorization')).toBe('Bearer session');
  expect(list?.headers.get('Time-Zone')).toBe(
    new Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  expect(SecureStore.setItem).toHaveBeenCalledWith('session-token', 'session');
});

it('explains why sign-in was refused, and allows another try', async () => {
  jest.mocked(requestIdToken).mockResolvedValue('id-token');
  mockApi.mockResolvedValue(
    reply(403, { message: 'This account is not allowed to sign in' }),
  );
  await openApp();
  await fireEvent.press(await signInButton());

  expect(
    await screen.findByText('This account is not allowed to sign in'),
  ).toBeOnTheScreen();
  expect(await signInButton()).toBeEnabled();
  expect(SecureStore.setItem).not.toHaveBeenCalled();
});

it('returns to sign-in when the session has ended', async () => {
  startSession('revoked');
  mockApi.mockResolvedValue(reply(401, { message: 'Not signed in' }));
  await openApp();
  expect(await signInButton()).toBeOnTheScreen();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('session-token');
});

it('says when there is no connection, and can try again', async () => {
  startSession('session');
  mockApi.mockRejectedValue(new TypeError('Network request failed'));
  await openApp();
  expect(
    await screen.findByText(/Can't reach the server/, {}, { timeout: 5000 }),
  ).toBeOnTheScreen();

  serveTasks(task);
  await press('Try again');
  expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
});

it('reports mistakes in the app, but not problems the user is told about', async () => {
  startSession('session');
  mockApi.mockRejectedValue(new Error('offline'));
  await openApp();
  await screen.findByText(/Can't reach the server/, {}, { timeout: 5000 });
  expect(captureException).not.toHaveBeenCalled();

  // Not a reply that the app can read.
  mockApi.mockImplementation(async () => new Response('{', { status: 200 }));
  await press('Try again');
  await waitFor(() =>
    expect(captureException).toHaveBeenCalledWith(expect.any(SyntaxError)),
  );
});

it('ignores a late reply about an earlier session', async () => {
  startSession('old');
  let answer: (response: Response) => void = () => {};
  let isHeld = false;
  serveTasks(task);
  const serveOthers = mockApi.getMockImplementation();
  mockApi.mockImplementation((request) => {
    // Only the first page of the list on screen, not the copy loaded ahead.
    const isPage = /\/tasks\?.*limit=/.test(request.url);
    if (serveOthers && (isHeld || !isPage)) return serveOthers(request);
    isHeld = true;
    return new Promise((resolve) => (answer = resolve));
  });
  await openApp();
  await waitFor(() => expect(isHeld).toBe(true));

  await act(() => startSession('new'));
  await act(async () => answer(reply(401, { message: 'Not signed in' })));
  // The copy that was loaded ahead is shown instead.
  expect(
    await screen.findByText(/^Could not refresh your tasks/),
  ).toBeOnTheScreen();
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
});

it('signs out from the account screen', async () => {
  startSession('session');
  serveTasks();
  await openApp();
  await openPage('Account');
  expect(await screen.findByText('Test Owner')).toBeOnTheScreen();
  expect(screen.getByText('owner@example.com')).toBeOnTheScreen();

  mockApi.mockRejectedValueOnce(new TypeError('Network request failed'));
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText(/Can't reach the server/)).toBeOnTheScreen();

  mockApi.mockResolvedValueOnce(reply(204));
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(await signInButton()).toBeOnTheScreen();
  expect(mockApi.mock.lastCall?.[0].url).toBe('http://api.test/auth/sign-out');
});

it('can sign out when the name and email cannot be loaded', async () => {
  startSession('session');
  serveTasks();
  const serveOthers = mockApi.getMockImplementation();
  mockApi.mockImplementation(async (request) =>
    request.url.endsWith('/auth/me')
      ? reply(400, { message: 'Not available' })
      : (serveOthers?.(request) ?? reply(404, {})),
  );
  await openApp();
  await openPage('Account');
  expect(
    await screen.findByText(/^Could not load your name and email/),
  ).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled();
});

it.each([
  { setting: 'off', isReduced: false, animation: 'ios_from_right' },
  { setting: 'on', isReduced: true, animation: 'none' },
])(
  'opens screens with $animation when reduced motion is $setting',
  async ({ isReduced, animation }) => {
    const setting = jest
      .spyOn(Reanimated, 'useReducedMotion')
      .mockReturnValue(isReduced);
    startSession('session');
    serveTasks();
    await openApp();
    await openPage('Account');

    const animations = screen.container
      .queryAll(({ props }) => 'stackAnimation' in props)
      .map(({ props }) => props.stackAnimation);
    setting.mockRestore();
    expect(animations).toEqual([animation, animation]);
  },
);

describe('push notifications', () => {
  const addresses = () =>
    Promise.all(
      mockApi.mock.calls
        .map(([request]) => request)
        .filter(({ url }) => url.endsWith('/push-address'))
        .map(async (request) => [
          request.method,
          ((await request.clone().json()) as { address: string }).address,
        ]),
    );
  /** Whether this build has Firebase, and they are turned on. */
  function setUp({ hasPush = true, isOn = true } = {}) {
    if (Constants.expoConfig) Constants.expoConfig.extra = { hasPush };
    jest
      .mocked(SecureStore.getItem)
      .mockImplementation((key) => (key === 'push-on' && isOn ? 'true' : null));
  }

  beforeEach(() => {
    startSession('session');
    serveHabits();
    mockTap(null);
  });
  afterEach(() => {
    if (Constants.expoConfig) Constants.expoConfig.extra = {};
    jest.mocked(SecureStore.getItem).mockReset().mockReturnValue(null);
    mockTapped = null;
  });

  it.each([
    ['habits', '/habits'],
    ['home', '/'],
    ['added_later', '/'],
    [undefined, '/'],
  ])('opens the right screen for %s, only once', async (screenName, path) => {
    await openApp();
    await openPage('Account');
    await act(() => mockTap({ screen: screenName }));
    await waitFor(() => expect(screen).toHavePathname(path));
    expect(mockTapped).toBeNull();
  });

  it('opens from another tab, and when a tap starts the app', async () => {
    mockTapped = { screen: 'habits' };
    await openApp('/');
    await waitFor(() => expect(screen).toHavePathname('/habits'));
    await act(() => mockTap({ screen: 'home' }));
    await waitFor(() => expect(screen).toHavePathname('/'));
  });

  it('waits for the user to sign in before opening one', async () => {
    endSession();
    await openApp('/');
    await signInButton();
    await act(() => mockTap({ screen: 'habits' }));
    await signInButton();
    await act(() => startSession('session'));
    await waitFor(() => expect(screen).toHavePathname('/habits'));
  });

  it('gives the API the address at the start and when it changes', async () => {
    setUp();
    await openApp();
    await openPage('Account');
    await waitFor(async () =>
      expect(await addresses()).toEqual([['PUT', 'address-1']]),
    );
    await act(() => mockAddressListener?.({ data: 'address-2' }));
    expect(await addresses()).toEqual([
      ['PUT', 'address-1'],
      ['PUT', 'address-2'],
    ]);
  });

  it.each([
    ['they are off', { isOn: false }],
    ['the build has no Firebase', { hasPush: false }],
  ])('sends no address while %s', async (_, options) => {
    setUp(options);
    await openApp();
    await openPage('Account');
    await act(() => mockAddressListener?.({ data: 'address-2' }));
    expect(await addresses()).toEqual([]);
  });

  it('removes shown notifications when the app is opened', async () => {
    jest.mocked(Notifications.dismissAllNotificationsAsync).mockClear();
    await openApp();
    await openPage('Account');
    expect(Notifications.dismissAllNotificationsAsync).toHaveBeenCalled();
  });
});

describe('task lists', () => {
  beforeEach(() => startSession('session'));

  it('shows each view, or a message when it is empty', async () => {
    serveTasks(
      {
        ...task,
        status: 'not_started',
        priority: 'high',
        projectId: 'p1',
        areaId: 'r1',
      },
      { ...task, id: 'a2', title: 'Hear from Sam', action: 'waiting' },
    );
    await openApp();
    expect(
      await screen.findByLabelText(
        'Buy milk, Next, Not started, High priority',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('1 task')).toBeOnTheScreen();

    await openView('Waiting');
    expect(await screen.findByText('Hear from Sam')).toBeOnTheScreen();
    expect(screen.queryByText('Buy milk')).toBeNull();

    await openView('Someday');
    expect(
      await screen.findByText('Nothing saved for someday.'),
    ).toBeOnTheScreen();
  });

  it('marks overdue dates in words', async () => {
    serveTasks(
      { ...task, dueDate: '2000-07-03' },
      { ...task, id: 'a2', title: 'Later', dueDate: '2999-07-03' },
    );
    await openApp();
    expect(
      await screen.findByLabelText(
        'Buy milk, Next, In progress, due 3 Jul 2000, overdue',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Later, Next, In progress, due 3 Jul 2999'),
    ).toBeOnTheScreen();
    expect(screen.getByText(/^\d+ days overdue$/)).toBeOnTheScreen();
  });

  it('does not call a task overdue on the day it is due', async () => {
    serveTasks({ ...task, dueDate: today() });
    await openApp();
    expect(await screen.findByText('Today')).toBeOnTheScreen();
    expect(screen.queryByText(/overdue/)).toBeNull();
  });

  it('copes with values added to the API after the app was built', async () => {
    const newer = { status: 'blocked', priority: 'urgent' } as unknown as Task;
    serveTasks({ ...task, ...newer });
    await openApp();
    expect(await screen.findByLabelText('Buy milk, Next')).toBeOnTheScreen();
  });

  it('marks a task done, and Undo returns its old status', async () => {
    const saved = { ...task };
    serveTasks(saved);
    await openApp();
    await fireEvent.press(await circle('Buy milk'));
    expect(await screen.findByText('Nothing to do next.')).toBeOnTheScreen();
    expect(saved.status).toBe('done');

    await press('Undo');
    expect(await circle('Buy milk')).not.toBeChecked();
    expect(saved.status).toBe('in_progress');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('reopens a task from Completed', async () => {
    const saved: Task = {
      ...task,
      status: 'done',
      completedAt: task.updatedAt,
    };
    serveTasks(saved);
    await openApp();
    await openView('Completed');
    expect(await circle('Buy milk')).toBeChecked();
    await fireEvent.press(await circle('Buy milk'));
    expect(
      await screen.findByText('No completed tasks yet.'),
    ).toBeOnTheScreen();
    expect(saved.status).toBe('not_started');
  });

  it('moves a task between lists when it is archived and restored', async () => {
    serveTasks({ ...task });
    await openApp();
    await press('Buy milk, Next, In progress');
    await press('Archive');
    await screen.findByRole('button', { name: 'Restore' });
    await act(() => router.back());
    expect(await screen.findByText('Nothing to do next.')).toBeOnTheScreen();

    await openView('Archived');
    await press('Buy milk, Next, In progress');
    await press('Restore');
    await screen.findByRole('button', { name: 'Archive' });
    await act(() => router.back());
    expect(await screen.findByText('Nothing is archived.')).toBeOnTheScreen();
  });

  it('explains a failed change, and leaves the task as it was', async () => {
    serveTasks(task);
    await openApp();
    const checkbox = await circle('Buy milk');
    mockApi.mockRejectedValueOnce(new TypeError('Network request failed'));
    await fireEvent.press(checkbox);
    expect(
      await screen.findByText("Couldn't update task status"),
    ).toBeOnTheScreen();
    expect(screen.getByText(/Can't reach the server/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(await circle('Buy milk')).not.toBeChecked();
  });

  it('keeps showing tasks when refreshing them fails', async () => {
    serveTasks(task);
    await openApp();
    await screen.findByText('Buy milk');
    mockApi.mockResolvedValue(reply(500));
    const list = screen.getByTestId('task-list');
    await act(async () => list.props.refreshControl?.props.onRefresh());
    expect(
      await screen.findByText(/^Could not refresh/, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Buy milk')).toBeOnTheScreen();
  });
});

describe('notifications', () => {
  beforeEach(() => startSession('session'));

  const pullToRefresh = () =>
    act(async () =>
      screen.getByTestId('home').props.refreshControl?.props.onRefresh(),
    );

  it('shows them on the homepage and nowhere else, and dismisses them', async () => {
    serve({ notifications: [adaTurns], notes: [paint] });
    await openApp('/');
    expect(await screen.findByText(adaTurns.text)).toBeOnTheScreen();
    await openPage('Notes');
    await screen.findByText('Paint colours');
    expect(screen.queryByText(adaTurns.text)).toBeNull();
    await openPage('Home');
    await press(`Dismiss: ${adaTurns.text}`);
    await waitFor(() =>
      expect(
        screen.queryByText(adaTurns.text, { includeHiddenElements: true }),
      ).toBeNull(),
    );
    expect(screen.getByText('Nothing is due today.')).toBeOnTheScreen();
  });

  it('loads them again on pulling to refresh', async () => {
    const notifications: Notification[] = [];
    serve({ notifications });
    await openApp('/');
    await screen.findByText('Nothing is due today.');
    notifications.push(adaTurns);
    await pullToRefresh();
    expect(await screen.findByText(adaTurns.text)).toBeOnTheScreen();
  });

  it('shows the tasks even when they cannot be loaded', async () => {
    serveTasks({ ...task, dueDate: today() });
    const serveOthers = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) =>
      request.url.endsWith('/notifications') || !serveOthers
        ? reply(500)
        : serveOthers(request),
    );
    await openApp('/');
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(screen.queryByText(/^Could not refresh/)).toBeNull();
  });

  it.each([
    ['earlier today', 0, true],
    ['yesterday', -1, false],
  ])(
    'without a connection, uses a copy from %s only that day',
    async (_, offset, isShown) => {
      serve({ notifications: [adaTurns], notes: [paint] });
      const app = await openApp('/');
      await waitFor(
        () => {
          expect(mockSaved).toContain(adaTurns.text);
          expect(mockSaved).toContain('Paint colours');
        },
        { timeout: 5000 },
      );
      await app.unmount();
      const loadedAt = new Date().setHours(0, 0, 0, 0) + offset;
      mockSaved = (mockSaved ?? '').replace(
        /"dataUpdatedAt":\d+/g,
        `"dataUpdatedAt":${loadedAt}`,
      );
      mockApi.mockRejectedValue(new TypeError('Network request failed'));

      await openApp('/');
      expect(
        await screen.findByText('Nothing is due today.'),
      ).toBeOnTheScreen();
      expect(screen.queryAllByText(adaTurns.text)).toHaveLength(
        isShown ? 1 : 0,
      );
      expect(screen.queryByRole('button', { name: /^Dismiss/ })).toBeNull();
    },
  );
});

describe('the homepage', () => {
  beforeEach(() => {
    // A function in React Native's own stand-in.
    AppState.currentState = 'active';
    startSession('session');
  });

  it('greets the user, and shows what is due', async () => {
    serveTasks(
      { ...task, dueDate: inDays(-1) },
      { ...task, id: 'a2', title: 'Call Sam', dueDate: today() },
      { ...task, id: 'a3', title: 'Later', dueDate: inDays(1) },
      { ...task, id: 'a4', title: 'No date' },
    );
    await openApp('/');
    expect(await screen.findByText(/^Good \w+, Test$/)).toBeOnTheScreen();
    // There whatever is due, unlike in a list.
    expect(screen.getByTestId('ship')).toBeOnTheScreen();
    expect(
      await screen.findByText('One thing is due today, and one is late.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Buy milk')).toBeOnTheScreen();
    expect(screen.getByText('1 day overdue')).toBeOnTheScreen();
    expect(screen.getByText('Call Sam')).toBeOnTheScreen();
    expect(screen.queryByText('No date')).toBeNull();
    // The list it is in says nothing about what to do today.
    expect(screen.queryByRole('button', { name: /^Action of/ })).toBeNull();
  });

  it('stops the ship once she has been scrolled past', async () => {
    serveTasks({ ...task, dueDate: today() });
    await openApp('/');
    const player = () =>
      screen.getByTestId('ship-video', { includeHiddenElements: true }).props
        .player as VideoPlayer;
    const scrollTo = (y: number) =>
      fireEvent.scroll(screen.getByTestId('home'), {
        nativeEvent: { contentOffset: { x: 0, y } },
      });
    await fireEvent(screen.getByTestId('ship-space'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 260 } },
    });
    expect(player().playing).toBe(true);

    // Part of her can still be seen, because she comes down as the page scrolls.
    await scrollTo(433);
    expect(player().playing).toBe(true);
    await scrollTo(434);
    expect(player().playing).toBe(false);
    await scrollTo(100);
    expect(player().playing).toBe(true);
  });

  it('finishes a task, which can be undone, and opens one', async () => {
    serveTasks({ ...task, dueDate: today() });
    await openApp('/');
    await fireEvent.press(await circle('Buy milk'));
    expect(
      await screen.findByText(
        'That’s everything for today. You finished one thing.',
      ),
    ).toBeOnTheScreen();
    expect(await circle('Buy milk')).toBeChecked();
    await press('Undo');
    expect(
      await screen.findByText('One thing is due today.'),
    ).toBeOnTheScreen();
    expect(await circle('Buy milk')).not.toBeChecked();
    await fireEvent.press(screen.getByLabelText(/^Buy milk, /));
    expect(await screen.findByDisplayValue('Buy milk')).toBeOnTheScreen();
  });

  it('moves a task to tomorrow by tapping its date', async () => {
    const saved = { ...task, dueDate: today() };
    serveTasks(saved);
    await openApp('/');
    await fireEvent.press(
      await screen.findByRole('button', { name: /^Due date of Buy milk/ }),
    );
    await press('Tomorrow');
    expect(await screen.findByText('Nothing is due today.')).toBeOnTheScreen();
    expect(saved.dueDate).toBe(inDays(1));
    expect(await screen.findByText('Coming up')).toBeOnTheScreen();
    await press('Buy milk');
    expect(await screen.findByDisplayValue('Buy milk')).toBeOnTheScreen();
  });

  it('finishes a task that is coming up, which can be undone', async () => {
    const saved = { ...task, dueDate: inDays(1) };
    serveTasks(saved);
    await openApp('/');
    await fireEvent.press(await circle('Buy milk'));
    await waitFor(() => expect(screen.queryByText('Coming up')).toBeNull());
    expect(saved.status).toBe('done');
    expect(await circle('Buy milk')).toBeChecked();
    await press('Undo');
    expect(await screen.findByText('Coming up')).toBeOnTheScreen();
    expect(await circle('Buy milk')).not.toBeChecked();
    expect(saved.status).toBe('in_progress');
    await press('Buy milk');
    expect(await screen.findByDisplayValue('Buy milk')).toBeOnTheScreen();
  });

  it('shows birthdays under the day that they are on', async () => {
    serve({
      birthdays: [
        { ...ada, nextDate: inDays(1), nextAge: 36 },
        {
          ...ada,
          id: 'd2',
          name: 'Archived',
          nextDate: inDays(1),
          archivedAt: time,
        },
        { ...ada, id: 'd3', name: 'Later', nextDate: inDays(3) },
        { ...ada, id: 'd4', name: 'Sam', nextDate: today(), nextAge: 30 },
      ],
    });
    await openApp('/');
    expect(await screen.findByLabelText('Ada turns 36')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^(Archived|Later) turns/)).toBeNull();
    const section = (name: string) => within(screen.getByLabelText(name));
    expect(section('Today').getByLabelText('Sam turns 30')).toBeOnTheScreen();
    expect(section('Today').queryByLabelText('Ada turns 36')).toBeNull();
    expect(
      section('Coming up').getByLabelText('Ada turns 36'),
    ).toBeOnTheScreen();
  });

  it('shows the calendar, without saving it on the phone', async () => {
    const none = {
      location: null,
      startsAt: null,
      endsAt: null,
      startsOn: null,
      endsOn: null,
    };
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    calendar = {
      status: 'on',
      events: [
        {
          ...none,
          id: 'c1',
          title: 'Book fair',
          isOwn: true,
          location: 'Market Hall',
          startsOn: inDays(-1),
          endsOn: today(),
        },
        {
          ...none,
          id: 'c2',
          title: 'Dinner',
          isOwn: false,
          startsAt: new Date(tomorrow.setHours(19, 0)).toISOString(),
          endsAt: new Date(tomorrow.setHours(22, 0)).toISOString(),
        },
      ],
    };
    serveTasks({ ...task, dueDate: today() });
    const app = await openApp('/');
    expect(
      await screen.findByLabelText('Yours, All day, Book fair, Market Hall'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Shared, 19:00, Dinner')).toBeOnTheScreen();
    await waitFor(() => expect(mockSaved).toContain('Buy milk'), {
      timeout: 5000,
    });
    expect(mockSaved).not.toMatch(/calendar|Book fair|Dinner/);

    await app.unmount();
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
    await openApp('/');
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/Book fair/)).toBeNull();
  });

  it('shows the morning briefing, without saving it on the phone', async () => {
    const text = 'Return the library books today, before 12:00.';
    let finish: () => void = () => undefined;
    answerBriefing = () =>
      new Promise((resolve) => {
        finish = () => resolve(reply(200, { text }));
      });
    serveTasks({ ...task, dueDate: today() });
    const app = await openApp('/');
    // The rest of the page does not wait for it.
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Loading your morning briefing'),
    ).toBeOnTheScreen();
    await act(async () => finish());
    expect(await screen.findByText(text)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Loading your morning briefing')).toBeNull();
    await waitFor(() => expect(mockSaved).toContain('Buy milk'), {
      timeout: 5000,
    });
    expect(mockSaved).not.toMatch(/briefing|library books/);

    await app.unmount();
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
    await openApp('/');
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(screen.queryByText(text)).toBeNull();
  });

  it.each([
    ['there is nothing to say', async () => reply(200, { text: null })],
    ['it cannot be loaded', async () => reply(503, { message: 'Broken' })],
  ])('shows no morning briefing when %s', async (_, answer) => {
    const asked = jest.fn(answer);
    answerBriefing = asked;
    serveTasks({ ...task, dueDate: today() });
    await openApp('/');
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    await waitFor(() =>
      expect(
        screen.queryByLabelText('Loading your morning briefing'),
      ).toBeNull(),
    );
    expect(asked).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Broken|briefing/)).toBeNull();
  });

  it('shows the tasks when the calendar cannot be read, and can try again', async () => {
    calendar = { status: 'unavailable', events: [] };
    serveTasks({ ...task, dueDate: today() });
    await openApp('/');
    expect(
      await screen.findByText('Could not load your calendar'),
    ).toBeOnTheScreen();
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    calendar = { status: 'on', events: [] };
    await press('Try again');
    await waitFor(() =>
      expect(screen.queryByText('Could not load your calendar')).toBeNull(),
    );
  });

  it('does not wait for the calendar', async () => {
    serveTasks({ ...task, dueDate: today() });
    const serveOthers = mockApi.getMockImplementation();
    mockApi.mockImplementation((request) =>
      request.url.endsWith('/calendar') || !serveOthers
        ? new Promise<Response>(() => undefined)
        : serveOthers(request),
    );
    await openApp('/');
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    await act(async () =>
      screen.getByTestId('home').props.refreshControl?.props.onRefresh(),
    );
    await waitFor(() =>
      expect(
        screen.getByTestId('home').props.refreshControl?.props.refreshing,
      ).toBe(false),
    );
  });

  it('leaves out what was done on the day of an old copy', async () => {
    serveTasks({ ...task, status: 'done', completedAt: time });
    const app = await openApp('/');
    expect(await circle('Buy milk')).toBeChecked();
    await waitFor(() => expect(mockSaved).toContain('done_today'), {
      timeout: 5000,
    });
    await app.unmount();
    const loadedAt = new Date().setHours(0, 0, 0, 0) - 1;
    mockSaved = (mockSaved ?? '').replace(
      /"dataUpdatedAt":\d+/g,
      `"dataUpdatedAt":${loadedAt}`,
    );
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
    await openApp('/');
    expect(await screen.findByText('Nothing is due today.')).toBeOnTheScreen();
    expect(screen.queryByText('Buy milk')).toBeNull();
    // Nothing is left in it.
    expect(screen.queryByText('Today')).toBeNull();
  });

  it('shows the saved tasks and name without a connection', async () => {
    serveTasks({ ...task, dueDate: today() });
    const app = await openApp('/');
    await waitFor(
      () => {
        expect(mockSaved).toContain('due_soon');
        expect(mockSaved).toContain('Test Owner');
      },
      { timeout: 5000 },
    );
    await app.unmount();
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
    await openApp('/');
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(screen.getByText(/, Test$/)).toBeOnTheScreen();
    expect(
      await screen.findByText(
        /^Could not refresh your tasks/,
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();
  });

  it('shows the weather, but does not save it on the phone', async () => {
    jest.mocked(getForegroundPermissionsAsync).mockResolvedValue({
      granted: true,
    } as LocationPermissionResponse);
    serveTasks({ ...task, dueDate: today() });
    const answer = mockApi.getMockImplementation();
    const bodies: unknown[] = [];
    mockApi.mockImplementation(async (request) => {
      if (new URL(request.url).pathname !== '/weather')
        return answer?.(request) ?? reply(500);
      bodies.push(await request.json());
      return reply(200, {
        temperature: 9,
        condition: 'cloudy',
        isDay: true,
        change: { hour: 16, condition: 'rain' },
      });
    });
    await openApp('/');
    expect(
      await screen.findByText('9° and dry, with rain from 4 pm'),
    ).toBeOnTheScreen();
    expect(bodies).toEqual([{ latitude: 48.9, longitude: 2.4 }]);
    await waitFor(() => expect(mockSaved).toContain('due_soon'), {
      timeout: 5000,
    });
    // Longer than the wait between writes.
    await act(() => jest.advanceTimersByTimeAsync(1500));
    expect(mockSaved).not.toMatch(/weather|location|temperature|48\.|latitude/);
  });

  it('says when nothing can be loaded, and can try again', async () => {
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
    await openApp('/');
    expect(
      await screen.findByText(
        'Could not load your tasks',
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();
    serveTasks({ ...task, dueDate: today() });
    await press('Try again');
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
  });
});

describe('without a connection', () => {
  const offline = () =>
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
  const isSaved = () =>
    waitFor(
      () => {
        for (const text of ['Buy milk', 'Hear from Sam', 'House', 'Home']) {
          expect(mockSaved).toContain(text);
        }
      },
      { timeout: 5000 },
    );
  /** What a new run of the app finds: a copy that was loaded an hour ago. */
  const makeOlder = () => {
    mockSaved = (mockSaved ?? '').replace(
      /"dataUpdatedAt":(\d+)/g,
      (_, time) => `"dataUpdatedAt":${Number(time) - 3_600_000}`,
    );
  };

  beforeEach(async () => {
    startSession('session');
    serveTasks(
      { ...task, description: 'Oat', projectId: 'p1', areaId: 'r1' },
      { ...task, id: 'a2', title: 'Hear from Sam', action: 'waiting' },
    );
    const app = await openApp();
    await isSaved();
    await app.unmount();
    makeOlder();
    offline();
  });

  it('shows the saved lists and tasks, even ones that were never opened', async () => {
    await openApp();
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(
      await screen.findByText(/Last updated/, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    await openView('Waiting');
    await fireEvent.press(await screen.findByLabelText(/^Hear from Sam/));
    expect(await screen.findByDisplayValue('Hear from Sam')).toBeOnTheScreen();
  });

  it('allows text to be edited only once the task has been refreshed', async () => {
    await openApp();
    await fireEvent.press(await screen.findByLabelText(/^Buy milk/));
    await screen.findByDisplayValue('Oat');
    expect(screen.getByLabelText('Description').props.editable).toBe(false);
    expect(
      await screen.findByText(
        /^Could not refresh this task/,
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();

    await act(() => router.back());
    serveTasks({ ...task, description: 'Written on the web' });
    await fireEvent.press(await screen.findByLabelText(/^Buy milk/));
    await screen.findByDisplayValue('Written on the web');
    await waitFor(() =>
      expect(screen.getByLabelText('Description').props.editable).toBe(true),
    );
  });

  it('shows projects and areas that were never opened, without editing their text', async () => {
    await openApp();
    await openPage('Areas');
    await press('Home');
    expect(await screen.findByDisplayValue('Home')).toBeOnTheScreen();
    expect(screen.getByLabelText('Name').props.editable).toBe(false);
    expect(screen.getByLabelText('Description').props.editable).toBe(false);
    expect(
      await screen.findByText(
        /^Could not refresh this area.* Last updated/,
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Buy milk/)).toBeOnTheScreen();

    await press('House, Not started');
    expect(await screen.findByDisplayValue('House')).toBeOnTheScreen();
    expect(screen.getByLabelText('Name').props.editable).toBe(false);
    expect(screen.getByLabelText('Description').props.editable).toBe(false);
    expect(screen.getByLabelText('Area: Home')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Buy milk/)).toBeOnTheScreen();
    expect(screen.queryByText('Hear from Sam')).toBeNull();
    await press('Filter by status: Unfinished');
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'All tasks' }),
    );
    expect(
      await screen.findByText(
        /^Completed tasks are not shown/,
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();

    await act(() => router.back());
    serveTasks();
    await press('House, Not started');
    await waitFor(() =>
      expect(screen.getByLabelText('Name').props.editable).toBe(true),
    );
  });

  it('keeps the saved copy after refreshing it fails', async () => {
    const app = await openApp();
    await screen.findByText(/Last updated/, {}, { timeout: 5000 });
    // Longer than the wait between writes.
    await act(() => jest.advanceTimersByTimeAsync(1500));
    await app.unmount();
    await openApp();
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
  });

  it('deletes the copy on signing out, and does not write it again', async () => {
    await openApp();
    await screen.findByText('Buy milk');
    await act(() => endSession());
    expect(mockSaved).toBeNull();
    await act(() => jest.advanceTimersByTimeAsync(1500));
    expect(mockSaved).toBeNull();
  });
});

describe('long lists', () => {
  const offline = () =>
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
  /** Numbered from 1, in the order that the API returns them. */
  const many = (count: number, input: Partial<Task> = {}) =>
    Array.from({ length: count }, (_, index) => ({
      ...task,
      ...input,
      id: `${input.action ?? 'next'}${index + 1}`,
      title: `Task ${index + 1}`,
    }));
  /** The list only draws the rows near the screen. */
  const loadedIds = () =>
    (screen.getByTestId('task-list').props as { data: Task[] }).data.map(
      ({ id }) => id,
    );
  const idsOf = (tasks: Task[]) => tasks.map(({ id }) => id);
  const expectLoaded = (tasks: Task[]) =>
    waitFor(() => expect(loadedIds()).toEqual(idsOf(tasks)), { timeout: 5000 });
  const offsets = () =>
    mockApi.mock.calls
      .map(([{ url }]) => new URL(url).searchParams)
      .filter((query) => query.get('view') === 'next' && query.has('limit'))
      .map((query) => query.get('offset'));
  const isSaved = (text: string) =>
    waitFor(() => expect(mockSaved).toContain(text), { timeout: 5000 });

  beforeEach(() => startSession('session'));

  it('load 25 at a time, and count everything', async () => {
    const tasks = many(55);
    serveTasks(...tasks);
    await openApp();
    await expectLoaded(tasks.slice(0, 25));
    expect(screen.getByText('55 tasks')).toBeOnTheScreen();
    await press('Load More');
    await expectLoaded(tasks.slice(0, 50));
    expect(screen.getByText('55 tasks')).toBeOnTheScreen();
    await press('Load More');
    await expectLoaded(tasks);
    expect(screen.getByText('55 tasks')).toBeOnTheScreen();
    expect(screen.queryByText('Load More')).toBeNull();
    expect(offsets()).toEqual(['0', '25', '50']);
  });

  it('continue from the saved copy when the connection is lost', async () => {
    const tasks = many(55);
    serveTasks(...tasks);
    await openApp();
    await expectLoaded(tasks.slice(0, 25));
    await isSaved('Task 55');
    offline();
    await press('Load More');
    await expectLoaded(tasks.slice(0, 50));
    expect(screen.getByText(/^Could not refresh your tasks/)).toBeOnTheScreen();
    await press('Load More');
    await expectLoaded(tasks);
    expect(screen.getByText('55 tasks')).toBeOnTheScreen();
    expect(screen.queryByText('Load More')).toBeNull();
  });

  it('can be read to the end without a connection', async () => {
    const tasks = many(30, { action: 'waiting' });
    serveTasks(...tasks);
    const app = await openApp();
    await isSaved('Task 30');
    await app.unmount();
    offline();
    await openApp();
    await openView('Waiting');
    await expectLoaded(tasks.slice(0, 25));
    expect(screen.getByText('30 tasks')).toBeOnTheScreen();
    await press('Load More');
    await expectLoaded(tasks);
  });

  it('show the newest copy without a connection, even if it is not the one last on screen', async () => {
    const waiting = { ...task, id: 'w1', title: 'Old', action: 'waiting' };
    serveTasks({ ...task }, waiting as Task);
    const app = await openApp();
    await openView('Waiting');
    await screen.findByText('Old');
    await openView('Next');
    // Changed elsewhere, then loaded ahead because of another change.
    waiting.title = 'New';
    await fireEvent.press(await circle('Buy milk'));
    await isSaved('New');
    await app.unmount();
    offline();
    await openApp();
    await openView('Waiting');
    expect(await screen.findByText('New')).toBeOnTheScreen();
    expect(screen.queryByText('Old')).toBeNull();
  });

  it('say when more cannot be loaded and there is no copy, and can try again', async () => {
    const tasks = many(30, { status: 'done', completedAt: time });
    serveTasks(...tasks);
    const app = await openApp();
    await openView('Completed');
    await expectLoaded(tasks.slice(0, 25));
    offline();
    await press('Load More');
    expect(
      await screen.findByText(
        /^Could not load more tasks/,
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();
    expect(loadedIds()).toHaveLength(25);
    expect(screen.queryByText(/^Could not refresh/)).toBeNull();
    serveTasks(...tasks);
    await press('Load More');
    await expectLoaded(tasks);
    expect(screen.queryByText(/^Could not load more/)).toBeNull();

    // What was opened is saved too, and its tasks can be opened.
    await isSaved('Task 30');
    await app.unmount();
    offline();
    await openApp();
    await openView('Completed');
    await expectLoaded(tasks);
    await fireEvent.press(await screen.findByLabelText(/^Task 1,/));
    expect(await screen.findByDisplayValue('Task 1')).toBeOnTheScreen();
  });

  it('load 25 at a time in a project too', async () => {
    serveTasks(...many(30, { projectId: 'p1' }));
    await openApp();
    await openPage('Projects');
    await press('House, Not started, area Home');
    expect(await screen.findByText('30 tasks')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Task 25\b/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Task 26\b/)).toBeNull();
    await press('Load More');
    expect(await screen.findByLabelText(/^Task 30\b/)).toBeOnTheScreen();
    expect(screen.queryByText('Load More')).toBeNull();
  });
});

describe('filters and sorting', () => {
  /** What the latest request for a list asked for. */
  const lastQuery = (path: string) => {
    const urls = mockApi.mock.calls.map(([{ url }]) => new URL(url));
    const url = urls.findLast(
      ({ pathname, searchParams }) =>
        // Lists that are loaded ahead have no limit.
        pathname === path && searchParams.has('limit'),
    );
    const { limit, offset, ...query } = Object.fromEntries(
      url?.searchParams ?? [],
    );
    expect({ limit, offset }).toEqual({ limit: '25', offset: '0' });
    return query;
  };
  /** Chooses an option, whether or not it has a count. */
  const choose = async (name: string) =>
    fireEvent.press(
      await screen.findByRole('radio', {
        name: new RegExp(`^${name}(, \\d+)?$`),
      }),
    );
  const findOption = (name: string) => screen.findByRole('radio', { name });

  beforeEach(() => startSession('session'));

  it('counts the books in each area, in the view that is open', async () => {
    serve({
      areas: [home, { ...home, id: 'r2', name: 'Work' }],
      books: [
        { ...dune, areaIds: ['r1', 'r2'] },
        { ...dune, id: 'k2', title: 'Emma', areaIds: ['r1'] },
        { ...dune, id: 'k3', title: 'Ulysses' },
        { ...dune, id: 'k4', title: 'Read', status: 'read', areaIds: ['r2'] },
      ],
    });
    await openApp();
    await openPage('Books');
    await screen.findByText('Ulysses');
    await press('Filter by area: All areas');
    expect(await findOption('All areas, 3')).toBeOnTheScreen();
    expect(await findOption('Home, 2')).toBeOnTheScreen();
    fireEvent.press(await findOption('Work, 1'));

    await openView('Read');
    await press('Filter by area: Work');
    expect(await findOption('All areas, 1')).toBeOnTheScreen();
    expect(await findOption('Home, 0')).toBeOnTheScreen();
  });

  it('counts only what the other filters allow', async () => {
    serve({
      areas: [home],
      projects: [
        house,
        { ...house, id: 'p2', name: 'Shed', status: 'done' },
        { ...house, id: 'p3', name: 'Trip', areaId: null, status: 'done' },
        { ...house, id: 'p4', name: 'Old', archivedAt: time },
      ],
    });
    await openApp();
    await openPage('Projects');
    await screen.findByText('Trip');
    await press('Filter by status: All statuses');
    fireEvent.press(await findOption('Done, 2'));
    await press('Filter by area: All areas');
    expect(await findOption('All areas, 2')).toBeOnTheScreen();
    expect(await findOption('Home, 1')).toBeOnTheScreen();
  });

  it('has no counts for archived notes, which are not saved', async () => {
    serve({
      areas: [home],
      notes: [
        { ...paint, areaId: 'r1' },
        { ...paint, id: 'n2', title: 'Old', archivedAt: time },
      ],
    });
    await openApp();
    await openPage('Notes');
    await screen.findByText('Paint colours');
    await press('Filter by area: All areas');
    expect(await findOption('No area, 0')).toBeOnTheScreen();
    fireEvent.press(await findOption('Home, 1'));
    await openView('Archived');
    await press('Filter by area: Home');
    expect(await findOption('No area')).toBeOnTheScreen();
  });

  it('counts tasks, except completed ones, which are not saved', async () => {
    serveTasks(
      { ...task, projectId: 'p1' },
      { ...task, id: 'a2', title: 'Call Sam' },
    );
    await openApp();
    await screen.findByText('Call Sam');
    await press('Filter by project: All projects');
    expect(await findOption('All projects, 2')).toBeOnTheScreen();
    fireEvent.press(await findOption('House, 1'));
    await openView('Completed');
    await press('Filter by project: House');
    expect(await findOption('All projects')).toBeOnTheScreen();
  });

  it('filters tasks, keeps the filter in other views, and starts new tasks with it', async () => {
    serveTasks(
      { ...task, projectId: 'p1' },
      { ...task, id: 'a2', title: 'Call Sam' },
    );
    await openApp();
    await screen.findByText('Call Sam');
    await press('Filter by project: All projects');
    await choose('House');
    await waitFor(() => expect(screen.queryByText('Call Sam')).toBeNull());
    expect(screen.getByText('Buy milk')).toBeOnTheScreen();

    await openView('Waiting');
    expect(
      await screen.findByText('Nothing matches these filters.'),
    ).toBeOnTheScreen();
    await press('New task');
    expect(await screen.findByLabelText('Project: House')).toBeOnTheScreen();
  });

  it('sorts tasks both ways, until another view is opened', async () => {
    serveTasks(task);
    await openApp();
    await press('Sort: default');
    await choose('Due date');
    await choose('Descending');
    await press('Done');
    await screen.findByLabelText('Sort: Due date, descending');
    await waitFor(() =>
      expect(lastQuery('/tasks')).toEqual({
        view: 'next',
        sort: 'dueDate',
        direction: 'desc',
      }),
    );

    await openView('Waiting');
    expect(await screen.findByLabelText('Sort: default')).toBeOnTheScreen();
    await waitFor(() =>
      expect(lastQuery('/tasks')).toEqual({ view: 'waiting' }),
    );
  });

  it('filters and sorts projects', async () => {
    serveTasks();
    await openApp();
    await openPage('Projects');
    await press('Filter by area: All areas');
    await choose('Home');
    await press('Sort: default');
    await choose('Name');
    await waitFor(() =>
      expect(lastQuery('/projects')).toEqual({
        view: 'active',
        areaId: 'r1',
        sort: 'name',
        direction: 'asc',
      }),
    );
  });

  it('filters projects by status and due date, and starts new ones with the status', async () => {
    serve({});
    await openApp();
    await openPage('Projects');
    await press('Filter by status: All statuses');
    await choose('In progress');
    await press('Filter by due date: Any due date');
    await choose('Due within a week');
    expect(
      await screen.findByText('Nothing matches these filters.'),
    ).toBeOnTheScreen();
    await waitFor(() =>
      expect(lastQuery('/projects')).toEqual({
        view: 'active',
        status: 'in_progress',
        due: 'within_week',
      }),
    );
    await press('New project');
    expect(
      await screen.findByLabelText('Status: In progress'),
    ).toBeOnTheScreen();
  });
});

describe('items with a description', () => {
  it.each([
    { tab: 'Tasks', label: /^Buy milk.*, has a description$/ },
    { tab: 'Projects', label: /^House.*, has a description$/ },
    { tab: 'Areas', label: /^Home.*, has a description$/ },
    { tab: 'Books', label: /^Dune.*, has a description$/ },
  ])('marks them in $tab', async ({ tab, label }) => {
    startSession('token');
    const description = 'Oat';
    serve({
      tasks: [
        { ...task, description },
        { ...task, id: 'a2', title: 'Plain', description: ' \n' },
      ],
      projects: [
        { ...house, description },
        { ...house, id: 'p2', name: 'Plain' },
      ],
      areas: [
        { ...home, description },
        { ...home, id: 'r2', name: 'Plain' },
      ],
      books: [
        { ...dune, description },
        { ...dune, id: 'k2', title: 'Plain' },
      ],
    });
    await openApp();
    await openPage(tab);
    expect(await screen.findByLabelText(label)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Plain/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Plain.*description/)).toBeNull();
    expect(screen.getAllByTestId('description-icon')).toHaveLength(1);
  });
});

describe('the menu', () => {
  beforeEach(() => startSession('session'));

  it('opens a page, and going back returns to the same tab', async () => {
    serve({ books: [{ ...dune }], areas: [{ ...home }] });
    await openApp();
    await openPage('Books');
    await openPage('Areas');
    expect(
      await screen.findByRole('button', { name: 'Home' }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('heading', { name: 'Menu' })).toBeNull();
    expect(screen).toHavePathname('/areas');

    await act(() => router.back());
    expect(screen).toHavePathname('/books');
  });

  it('closes without opening anything', async () => {
    serve({});
    await openApp();
    await press('Menu');
    expect(
      await screen.findByRole('heading', { name: 'Menu' }),
    ).toBeOnTheScreen();
    await press('Close');
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Menu' })).toBeNull(),
    );
    expect(screen).toHavePathname('/tasks');
  });
});

describe('the tab bar', () => {
  beforeEach(() => startSession('session'));

  it('stays below a page, and marks the tab it was opened from', async () => {
    serve({ books: [{ ...dune }], areas: [{ ...home }] });
    await openApp();
    await openPage('Books');
    await openPage('Areas');
    await press('Home');
    expect(screen).toHavePathname('/areas/r1');
    expect(screen.getByRole('tab', { name: 'Books' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Tasks' })).not.toBeSelected();
  });

  it('opens another tab from a page, and closes the page', async () => {
    serve({ areas: [{ ...home }] });
    await openApp();
    await openPage('Areas');
    await press('Home');
    await openPage('Books');
    expect(screen).toHavePathname('/books');
    expect(screen.getByRole('tab', { name: 'Books' })).toBeSelected();
    expect(router.canDismiss()).toBe(false);
  });

  it('returns to the list when its own tab is pressed on a page', async () => {
    serve({ tasks: [{ ...task }] });
    await openApp();
    await act(() => router.navigate('/tasks/a1'));
    expect(screen).toHavePathname('/tasks/a1');
    await openPage('Tasks');
    expect(screen).toHavePathname('/tasks');
  });

  it.each([
    { tab: 'Books', from: 'the right', isReduced: false, widths: 1 },
    { tab: 'Home', from: 'the left', isReduced: false, widths: -1 },
    { tab: 'Books', from: 'nowhere', isReduced: true, widths: null },
  ])(
    'slides $tab in from $from when reduced motion is $isReduced',
    async ({ tab, isReduced, widths }) => {
      const setting = jest
        .spyOn(Reanimated, 'useReducedMotion')
        .mockReturnValue(isReduced);
      serve({});
      await openApp('/tasks');
      await openPage(tab);
      setting.mockRestore();

      // The phone runs the animation, so here a tab stays where it starts.
      const opened = screen.container
        .queryAll(({ props }) => props.activityState === 2)
        .at(-1);
      const [scene] = opened?.children ?? [];
      if (!scene || typeof scene === 'string') throw new Error('No tab');
      expect(StyleSheet.flatten(scene.props.style).transform).toEqual(
        widths === null
          ? undefined
          : [{ translateX: widths * Dimensions.get('window').width }],
      );
    },
  );

  it('asks before leaving a form with unsaved text', async () => {
    serve({});
    await openApp();
    await act(() => router.navigate('/areas/new'));
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Garden');
    await openPage('Books');
    expect(await screen.findByText('Discard this area?')).toBeOnTheScreen();
    expect(screen).toHavePathname('/areas/new');
    await press('Discard');
    await waitFor(() => expect(screen).toHavePathname('/books'));
  });

  it('is not shown before signing in', async () => {
    await act(() => endSession());
    await openApp();
    await signInButton();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Home' })).toBeNull();
  });
});

describe('project and area lists', () => {
  beforeEach(() => startSession('session'));

  it('shows projects with their areas, and areas', async () => {
    serve({ projects: [{ ...house }], areas: [{ ...home }] });
    await openApp();
    await openPage('Projects');
    expect(
      await screen.findByLabelText('House, Not started, area Home'),
    ).toBeOnTheScreen();
    expect(screen.getByText('1 project')).toBeOnTheScreen();

    await act(() => router.back());
    await openPage('Areas');
    expect(
      await screen.findByRole('button', { name: 'Home' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('1 area')).toBeOnTheScreen();
  });

  it('describes the status and due date of a project in words', async () => {
    const undated = { ...house, areaId: null };
    const dated = { ...undated, dueDate: '2000-07-03' };
    // Added to the API after the app was built.
    const newer = { status: 'blocked' } as unknown as object;
    serve({
      projects: [
        dated,
        { ...dated, id: 'p2', name: 'Shed', status: 'done' },
        { ...undated, id: 'p3', name: 'Attic', ...newer },
      ],
    });
    await openApp();
    await openPage('Projects');
    for (const label of [
      'House, Not started, due 3 Jul 2000, overdue',
      'Shed, Done, due 3 Jul 2000',
      'Attic',
    ]) {
      expect(await screen.findByLabelText(label)).toBeOnTheScreen();
    }
  });

  it('has its own message for each empty list', async () => {
    serve({});
    await openApp();
    await openPage('Projects');
    expect(await screen.findByText('No projects yet.')).toBeOnTheScreen();
    await openView('Archived');
    expect(await screen.findByText('Nothing is archived.')).toBeOnTheScreen();
    await act(() => router.back());
    await openPage('Areas');
    expect(await screen.findByText('No areas yet.')).toBeOnTheScreen();
  });

  it('moves a project between lists when it is archived', async () => {
    serve({ projects: [{ ...house }], areas: [home] });
    await openApp();
    await openPage('Projects');
    await press('House, Not started, area Home');
    await press('Archive');
    await screen.findByRole('button', { name: 'Restore' });
    await act(() => router.back());
    expect(await screen.findByText('No projects yet.')).toBeOnTheScreen();

    await openView('Archived');
    expect(await screen.findByText('House')).toBeOnTheScreen();
  });

  it('restores an archived area', async () => {
    serve({ areas: [{ ...home, archivedAt: time }] });
    await openApp();
    await openPage('Areas');
    await openView('Archived');
    await press('Home');
    await press('Restore');
    expect(
      await screen.findByRole('button', { name: 'Archive' }),
    ).toBeOnTheScreen();
    await act(() => router.back());
    await openView('Active');
    expect(await screen.findByText('Home')).toBeOnTheScreen();
  });

  it('says when projects cannot be loaded, and can try again', async () => {
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
    await openApp();
    await openPage('Projects');
    expect(
      await screen.findByText(
        'Could not load your projects',
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();

    serve({ projects: [{ ...house }], areas: [{ ...home }] });
    await press('Try again');
    expect(await screen.findByText('House')).toBeOnTheScreen();
  });
});

describe('adding a task', () => {
  beforeEach(() => startSession('session'));

  it('creates a task with the chosen fields, in the current view', async () => {
    const saved: Task[] = [];
    serveTasks(...saved);
    await openApp();
    await openView('Waiting');
    await press('New task');
    expect(await screen.findByLabelText('Action: Waiting')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Title'), 'Hear from Sam');
    await fireEvent.changeText(
      screen.getByLabelText('Description'),
      '- [ ] Call',
    );
    await press('Priority: none');
    await fireEvent.press(await screen.findByRole('radio', { name: 'High' }));
    await press('Create');

    expect(
      await screen.findByLabelText(
        /^Hear from Sam, Waiting, Not started, High priority/,
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(/^Hear from Sam/));
    expect(await screen.findByDisplayValue('- [ ] Call')).toBeOnTheScreen();
  });

  it('asks for a due date for a scheduled task', async () => {
    serveTasks();
    await openApp();
    await openView('Scheduled');
    await press('New task');
    await fireEvent.changeText(
      await screen.findByLabelText('Title'),
      'Dentist',
    );
    await press('Create');
    expect(
      await screen.findByText('A scheduled task needs a due date'),
    ).toBeOnTheScreen();

    await press('Due date: none');
    await press('Today');
    expect(screen.queryByText('A scheduled task needs a due date')).toBeNull();
    await press('Create');
    expect(await screen.findByText('Dentist')).toBeOnTheScreen();
  });

  it('keeps what was typed when creating fails', async () => {
    serveTasks();
    await openApp();
    await press('New task');
    await fireEvent.changeText(
      await screen.findByLabelText('Title'),
      'Dentist',
    );
    mockApi.mockResolvedValueOnce(reply(400, { message: 'Not allowed' }));
    await press('Create');
    expect(await screen.findByText("Couldn't create task")).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Dentist')).toBeOnTheScreen();

    await press('Create');
    expect(await screen.findByText('Dentist')).toBeOnTheScreen();
    // It was only true of the first try.
    expect(screen.queryByText("Couldn't create task")).toBeNull();
  });

  it('asks before discarding what was typed', async () => {
    serveTasks();
    await openApp();
    await press('New task');
    await fireEvent.changeText(
      await screen.findByLabelText('Title'),
      'Dentist',
    );
    await act(() => router.back());
    expect(await screen.findByText('Discard this task?')).toBeOnTheScreen();
    await press('Keep editing');
    expect(screen.queryByText('Discard this task?')).toBeNull();
    expect(screen.getByDisplayValue('Dentist')).toBeOnTheScreen();

    await act(() => router.back());
    await press('Discard');
    expect(await screen.findByText('Nothing to do next.')).toBeOnTheScreen();
    expect(screen.queryByDisplayValue('Dentist')).toBeNull();
  });
});

describe('the suggested area of a new task', () => {
  const accept = 'Use suggested area, Home';
  const type = async (title: string) =>
    fireEvent.changeText(await screen.findByLabelText('Title'), title);
  /** Long enough for it to ask, if it is going to. */
  const settle = () => act(() => jest.advanceTimersByTimeAsync(800));

  beforeEach(() => {
    startSession('session');
    serveTasks();
    suggestedAreaId = home.id;
  });

  it('is filled in only once it is pressed, and then saved', async () => {
    await openApp();
    await press('New task');
    await type('Fix the tap');
    expect(
      await screen.findByRole('button', { name: accept }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Area: none')).toBeOnTheScreen();

    await press(accept);
    expect(screen.getByLabelText('Area: Home')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: accept })).toBeNull();
    await type('Fix the kitchen tap');
    await settle();
    expect(suggestionsAsked).toHaveLength(1);

    await press('Create');
    expect(await screen.findByText('Fix the kitchen tap')).toBeOnTheScreen();
    expect(createdBodies).toMatchObject([
      { title: 'Fix the kitchen tap', areaId: home.id },
    ]);
    // The same ID, so that the two can be compared.
    expect(suggestionsAsked).toEqual([
      { taskId: (createdBodies[0] as Task).id, title: 'Fix the tap' },
    ]);
    // The title must never be in the copy on the phone.
    expect(mockSaved).not.toContain('Fix the tap');
  });

  it('goes away when a project is chosen', async () => {
    await openApp();
    await press('New task');
    await type('Fix the tap');
    await screen.findByRole('button', { name: accept });
    await press('Project: none');
    await fireEvent.press(await screen.findByRole('radio', { name: 'House' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: accept })).toBeNull(),
    );
    await type('Fix the kitchen tap');
    await settle();
    expect(suggestionsAsked).toHaveLength(1);
  });

  it('is not asked for without a connection', async () => {
    mockIsConnected = false;
    await openApp();
    await press('New task');
    await type('Fix the tap');
    await settle();
    expect(suggestionsAsked).toEqual([]);
  });
});

describe('adding a task without a connection', () => {
  const offline = () => {
    mockIsConnected = false;
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
  };
  /** Android says that there is a connection again. */
  const reconnect = () =>
    act(() => {
      mockIsConnected = true;
      mockNetworkListeners.forEach((listener) =>
        listener({ isConnected: true }),
      );
    });
  /** What was sent to create tasks. */
  const sent = () =>
    mockApi.mock.calls.filter(
      ([{ method, url }]) => method === 'POST' && url.endsWith('/tasks'),
    );
  const waitingRow = (title: string) =>
    screen.findByLabelText(new RegExp(`^${title}, Waiting to upload`));

  async function add(title: string) {
    await press('New task');
    await fireEvent.changeText(await screen.findByLabelText('Title'), title);
    await press('Create');
  }
  async function openThenLoseConnection() {
    startSession('session');
    serveTasks({ ...task });
    const app = await openApp();
    await screen.findByText('Buy milk');
    // The lists that were loaded ahead.
    await waitFor(
      () => {
        for (const text of ['Buy milk', 'House', 'Home']) {
          expect(mockSaved).toContain(text);
        }
      },
      { timeout: 5000 },
    );
    offline();
    return app;
  }

  it('keeps it in its list, and sends it once there is a connection', async () => {
    await openThenLoseConnection();
    await add('Dentist');
    expect(await waitingRow('Dentist')).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't create task")).toBeNull();
    expect(
      screen.queryByRole('checkbox', { name: 'Done: Dentist' }),
    ).toBeNull();
    expect(mockWaiting.size).toBe(1);
    await openView('Someday');
    await waitFor(() => expect(screen.queryByText('Dentist')).toBeNull());
    await openView('Next');

    serveTasks({ ...task });
    await reconnect();
    expect(await circle('Dentist')).toBeOnTheScreen();
    await waitFor(() =>
      expect(screen.queryByLabelText(/Waiting to upload/)).toBeNull(),
    );
    expect(mockWaiting.size).toBe(0);
  });

  it('keeps it when there is no reply, and sends it with the same ID', async () => {
    startSession('session');
    serveTasks();
    await openApp();
    const serveOthers = mockApi.getMockImplementation();
    const ids: string[] = [];
    mockApi.mockImplementation(async (request) => {
      if (request.method !== 'POST') {
        return serveOthers?.(request) ?? reply(404, {});
      }
      ids.push(((await request.clone().json()) as Task).id);
      const created = (await serveOthers?.(request)) ?? reply(404, {});
      if (ids.length > 1) return created;
      // The first creates it, but its reply is lost, so the request times out.
      return new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Aborted')), 20_000),
      );
    });
    await add('Dentist');
    await act(() => jest.advanceTimersByTimeAsync(5000));
    expect(await waitingRow('Dentist')).toBeOnTheScreen();
    expect(ids).toHaveLength(1);
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
    expect(await circle('Dentist')).toBeOnTheScreen();
    await waitFor(() => expect(mockWaiting.size).toBe(0));
  });

  it('saves it before sending it, and keeps it if the session has ended', async () => {
    startSession('session');
    serveTasks();
    await openApp();
    const serveOthers = mockApi.getMockImplementation();
    const saved: number[] = [];
    mockApi.mockImplementation(async (request) => {
      if (request.method !== 'POST') {
        return serveOthers?.(request) ?? reply(404, {});
      }
      saved.push(mockWaiting.size);
      return reply(401, { message: 'Not signed in' });
    });
    await add('Dentist');
    expect(await signInButton()).toBeOnTheScreen();
    expect(saved).toEqual([1]);
    expect(mockWaiting.size).toBe(1);
  });

  it('tries again after a minute when the API fails', async () => {
    startSession('session');
    serveTasks();
    await openApp();
    const serveOthers = mockApi.getMockImplementation();
    let isFailing = true;
    mockApi.mockImplementation(async (request) =>
      request.method === 'POST' && isFailing
        ? reply(503)
        : (serveOthers?.(request) ?? reply(404, {})),
    );
    await add('Dentist');
    expect(await waitingRow('Dentist')).toBeOnTheScreen();
    isFailing = false;
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    expect(await circle('Dentist')).toBeOnTheScreen();
    await waitFor(() => expect(mockWaiting.size).toBe(0));
  });

  it('still shows it when it was sent but the lists cannot be refreshed', async () => {
    startSession('session');
    serveTasks();
    await openApp();
    await screen.findByText('Nothing to do next.');
    const serveOthers = mockApi.getMockImplementation();
    let isLost = false;
    mockApi.mockImplementation(async (request) => {
      if (isLost) throw new TypeError('Network request failed');
      if (request.method === 'POST') isLost = true;
      return serveOthers?.(request) ?? reply(404, {});
    });
    await add('Dentist');
    expect(
      await screen.findByLabelText(/^Dentist, Uploaded/, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    isLost = false;
    await reconnect();
    expect(await circle('Dentist')).toBeOnTheScreen();
    await waitFor(() => expect(mockWaiting.size).toBe(0));
    expect(sent()).toHaveLength(1);
  });

  it('is still there after the app or the session has ended', async () => {
    const app = await openThenLoseConnection();
    await add('Dentist');
    await waitingRow('Dentist');
    await act(() => endSession());
    expect(await signInButton()).toBeOnTheScreen();
    expect(screen.queryByText('Dentist')).toBeNull();
    expect(mockWaiting.size).toBe(1);
    await app.unmount();

    serveTasks();
    await act(() => startSession('session'));
    await openApp();
    expect(await circle('Dentist')).toBeOnTheScreen();
    await waitFor(() => expect(mockWaiting.size).toBe(0));
  });

  it('shows why one was refused, sends the others, and lets it be changed', async () => {
    await openThenLoseConnection();
    await add('Dentist');
    await waitingRow('Dentist');
    await add('Plumber');
    await waitingRow('Plumber');

    serveTasks();
    const serveOthers = mockApi.getMockImplementation();
    let isRefused = true;
    mockApi.mockImplementation(async (request) => {
      if (request.method === 'POST') {
        const { title } = (await request.clone().json()) as Task;
        if (title === 'Dentist' && isRefused) {
          return reply(400, { message: 'This project is archived' });
        }
      }
      return serveOthers?.(request) ?? reply(404, {});
    });
    await reconnect();
    expect(await circle('Plumber')).toBeOnTheScreen();
    expect(
      await screen.findByLabelText(
        /^Dentist, Couldn't upload. This project is archived/,
      ),
    ).toBeOnTheScreen();
    // So that it is noticed, wherever it was going to be.
    await openView('Someday');
    expect(
      await screen.findByLabelText(/^Dentist, Couldn't upload/),
    ).toBeOnTheScreen();
    await openView('Next');
    const count = sent().length;
    await reconnect();
    expect(sent()).toHaveLength(count);

    await fireEvent.press(await screen.findByLabelText(/^Dentist, Couldn't/));
    await fireEvent.changeText(
      await screen.findByDisplayValue('Dentist'),
      'Call the dentist',
    );
    isRefused = false;
    await press('Create');
    expect(await circle('Call the dentist')).toBeOnTheScreen();
    expect(screen.queryByText('Dentist')).toBeNull();
    expect(mockWaiting.size).toBe(0);
  });

  it('is on the homepage while it is due, or if it is refused', async () => {
    startSession('session');
    serveTasks();
    await openApp('/');
    await screen.findByText('Nothing is due today.');
    offline();
    await press('New task');
    await fireEvent.changeText(
      await screen.findByLabelText('Title'),
      'Dentist',
    );
    await press('Due date: none');
    await press('Today');
    await press('Create');
    expect(await waitingRow('Dentist')).toBeOnTheScreen();
    expect(screen.getByText('One thing is due today.')).toBeOnTheScreen();
    await add('Plumber');
    await waitFor(() => expect(mockWaiting.size).toBe(2));
    // It has no due date.
    expect(screen.queryByText('Plumber')).toBeNull();

    serveTasks();
    const serveOthers = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) => {
      if (request.method === 'POST') {
        const { title } = (await request.clone().json()) as Task;
        if (title === 'Plumber') return reply(400, { message: 'Not allowed' });
      }
      return serveOthers?.(request) ?? reply(404, {});
    });
    await reconnect();
    expect(await circle('Dentist')).toBeOnTheScreen();
    await waitFor(() =>
      expect(screen.queryByLabelText(/Waiting to upload/)).toBeNull(),
    );
    expect(screen.getByText('Not uploaded')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(/^Plumber, Couldn't upload/));
    expect(await screen.findByDisplayValue('Plumber')).toBeOnTheScreen();
  });

  it('discards one that was refused, after asking', async () => {
    await openThenLoseConnection();
    await add('Dentist');
    await waitingRow('Dentist');
    serveTasks();
    const serveOthers = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) =>
      request.method === 'POST'
        ? reply(400, { message: 'This project is archived' })
        : (serveOthers?.(request) ?? reply(404, {})),
    );
    await reconnect();
    await fireEvent.press(await screen.findByLabelText(/^Dentist, Couldn't/));
    await press('Discard task');
    await press('Discard');
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(screen.queryByText('Dentist')).toBeNull();
    expect(mockWaiting.size).toBe(0);
  });

  it('shows it in its project, and in the area of that project', async () => {
    await openThenLoseConnection();
    await openPage('Projects');
    await press('House, Not started, area Home');
    await add('Paint the door');
    expect(await waitingRow('Paint the door')).toBeOnTheScreen();
    await act(() => router.back());
    await act(() => router.back());
    await openPage('Areas');
    await press('Home');
    expect(await waitingRow('Paint the door')).toBeOnTheScreen();
  });

  it('asks before signing out would lose one', async () => {
    await openThenLoseConnection();
    await add('Dentist');
    await waitingRow('Dentist');
    serveTasks();
    const serveOthers = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) =>
      request.method !== 'POST'
        ? (serveOthers?.(request) ?? reply(404, {}))
        : reply(request.url.endsWith('/auth/sign-out') ? 204 : 500),
    );
    await openPage('Account');
    await press('Sign out');
    expect(
      await screen.findByText(/^1 task could not be uploaded/),
    ).toBeOnTheScreen();
    expect(mockWaiting.size).toBe(1);
    await press('Cancel');
    await press('Sign out');
    await screen.findByText(/^1 task could not be uploaded/);
    const [, confirm] = screen.getAllByRole('button', { name: 'Sign out' });
    if (confirm) await fireEvent.press(confirm);
    expect(await signInButton()).toBeOnTheScreen();
    expect(mockWaiting.size).toBe(0);
  });
});

describe('adding projects and areas', () => {
  const garden: Area = { ...home, id: 'r2', name: 'Garden' };

  beforeEach(() => startSession('session'));

  it('creates an area with a description', async () => {
    const areas: Area[] = [];
    serve({ areas });
    await openApp();
    await openPage('Areas');
    await press('New area');
    const name = await screen.findByLabelText('Name');
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
    await fireEvent.changeText(name, 'Work');
    await fireEvent.changeText(
      screen.getByLabelText('Description'),
      '- [ ] Desk',
    );
    await press('Create');
    expect(
      await screen.findByRole('button', { name: 'Work, has a description' }),
    ).toBeOnTheScreen();
    expect(areas[0]).toMatchObject({ description: '- [ ] Desk' });
  });

  it('creates a project in the chosen area', async () => {
    const projects: Project[] = [];
    serve({ projects, areas: [home, garden] });
    await openApp();
    await openPage('Projects');
    await press('New project');
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Shed');
    await press('Status: Not started');
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'In progress' }),
    );
    await press('Due date: none');
    await press('Today');
    await press('Area: none');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Garden' }));
    await press('Create');
    expect(
      await screen.findByRole('button', {
        name: /^Shed, In progress, due .*, today, area Garden$/,
      }),
    ).toBeOnTheScreen();
    expect(projects[0]).toMatchObject({
      status: 'in_progress',
      dueDate: today(),
      areaId: 'r2',
      description: null,
    });
  });

  it('starts a project in the area on screen', async () => {
    serve({ areas: [home, garden] });
    await openApp();
    await openPage('Areas');
    await press('Garden');
    await press('New project');
    expect(await screen.findByLabelText('Area: Garden')).toBeOnTheScreen();
  });

  it('adds no project to an archived area', async () => {
    serve({ areas: [{ ...home, archivedAt: time }] });
    await openApp();
    await openPage('Areas');
    await openView('Archived');
    await press('Home');
    await screen.findByText('No projects in this area.');
    expect(screen.queryByRole('button', { name: 'New project' })).toBeNull();
  });

  it('keeps what was typed when creating fails', async () => {
    serve({});
    await openApp();
    await openPage('Areas');
    await press('New area');
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Work');
    mockApi.mockRejectedValueOnce(new TypeError('Network request failed'));
    await press('Create');
    expect(await screen.findByText("Couldn't create area")).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Work')).toBeOnTheScreen();
  });
});

describe('the task screen', () => {
  beforeEach(() => startSession('session'));

  const openTask = async () => {
    await openApp();
    await fireEvent.press(await screen.findByLabelText(/^Buy milk/));
    await screen.findByDisplayValue('Buy milk');
  };

  it('changes a property, and returns it if saving fails', async () => {
    const saved = { ...task };
    serveTasks(saved);
    await openTask();
    await press('Priority: none');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Low' }));
    await waitFor(() => expect(saved.priority).toBe('low'));
    // The new value on screen is enough.
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();

    await press('Priority: Low');
    const high = await screen.findByRole('radio', { name: 'High' });
    mockApi.mockResolvedValueOnce(reply(500));
    await fireEvent.press(high);
    expect(
      await screen.findByText("Couldn't update task priority"),
    ).toBeOnTheScreen();
    expect(await screen.findByLabelText('Priority: Low')).toBeOnTheScreen();
  });

  it('asks for a due date before scheduling', async () => {
    const saved = { ...task };
    serveTasks(saved);
    await openTask();
    await press('Action: Next');
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'Scheduled' }),
    );
    await screen.findByText('A scheduled task needs a due date');
    await press('Tomorrow');
    await waitFor(() => expect(saved.action).toBe('scheduled'));
    expect(await screen.findByLabelText('Action: Scheduled')).toBeOnTheScreen();
    expect(saved.dueDate).not.toBeNull();
  });

  it('saves text on leaving the field, exactly as typed', async () => {
    const saved = { ...task };
    serveTasks(saved);
    await openTask();
    const description = screen.getByLabelText('Description');
    await fireEvent.changeText(description, '- [ ] Oat\n\n> Not soya');
    await fireEvent(description, 'blur');
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect(saved.description).toBe('- [ ] Oat\n\n> Not soya');
  });

  it('never saves an empty title', async () => {
    const saved = { ...task };
    serveTasks(saved);
    await openTask();
    const title = screen.getByLabelText('Title');
    await fireEvent.changeText(title, ' ');
    await fireEvent(title, 'blur');
    expect(await screen.findByDisplayValue('Buy milk')).toBeOnTheScreen();
    expect(saved.title).toBe('Buy milk');
  });

  it('saves on going back, and keeps text that could not be saved', async () => {
    const saved = { ...task };
    serveTasks(saved);
    await openTask();
    await fireEvent.changeText(screen.getByLabelText('Description'), 'Oat');
    mockApi.mockResolvedValueOnce(reply(400, { message: 'Not allowed' }));
    await act(() => router.back());
    expect(
      await screen.findByText("Couldn't update task description"),
    ).toBeOnTheScreen();
    expect(saved.description).toBeNull();

    await fireEvent.press(await screen.findByLabelText(/^Buy milk/));
    expect(await screen.findByDisplayValue('Oat')).toBeOnTheScreen();
    await fireEvent(screen.getByLabelText('Description'), 'blur');
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect(saved.description).toBe('Oat');
  });

  /** Android draws these itself, so they are not text on the screen. */
  const headerTitles = () =>
    screen.container
      .queryAll(({ props }) => typeof props.title === 'string')
      .map(({ props }) => props.title as string);

  it('archives and restores', async () => {
    serveTasks({ ...task });
    await openTask();
    await press('Archive');
    expect(
      await screen.findByRole('button', { name: 'Restore' }),
    ).toBeOnTheScreen();
    // The button has no words, so the title says it.
    expect(headerTitles()).toContain('Archived task');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    await press('Restore');
    expect(
      await screen.findByRole('button', { name: 'Archive' }),
    ).toBeOnTheScreen();
    expect(headerTitles()).not.toContain('Archived task');
  });
});

describe('the project and area screens', () => {
  const garden: Area = { ...home, id: 'r2', name: 'Garden' };
  const inHouse: Task = { ...task, projectId: 'p1', areaId: 'r1' };
  const open = async (tab: string, name: string | RegExp) => {
    await openApp();
    await openPage(tab);
    await fireEvent.press(await screen.findByRole('button', { name }));
    await screen.findByLabelText('Name');
  };

  beforeEach(() => startSession('session'));

  it('shows the tasks in a project, and finished ones when asked', async () => {
    serve({
      projects: [house],
      areas: [home],
      tasks: [
        inHouse,
        {
          ...inHouse,
          id: 'a2',
          title: 'Paint',
          status: 'done',
          completedAt: time,
        },
        { ...task, id: 'a3', title: 'Call Sam' },
      ],
    });
    await open('Projects', 'House, Not started, area Home');
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(await screen.findByText('1 task')).toBeOnTheScreen();
    expect(screen.queryByText('Paint')).toBeNull();
    await press('Filter by status: Unfinished');
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'All tasks' }),
    );
    expect(await screen.findByText('Paint')).toBeOnTheScreen();
    expect(screen.getByText('Buy milk')).toBeOnTheScreen();
    expect(screen.queryByText('Call Sam')).toBeNull();
    expect(screen.queryByText(/^Completed tasks are not shown/)).toBeNull();

    await press('New task');
    expect(await screen.findByLabelText('Project: House')).toBeOnTheScreen();
  });

  it('hides the sort and filter of empty lists', async () => {
    serve({ projects: [house], areas: [home] });
    await open('Projects', 'House, Not started, area Home');
    expect(
      await screen.findByText('No tasks in this project.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('No notes in this project.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Sort/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Filter/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'New task' })).toBeOnTheScreen();
  });

  it('keeps the filter when every task is finished', async () => {
    const done: Task = { ...inHouse, status: 'done', completedAt: time };
    serve({ projects: [house], areas: [home], tasks: [done] });
    await open('Projects', 'House, Not started, area Home');
    expect(
      await screen.findByText('No unfinished tasks in this project.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Sort/ })).toBeNull();
    await press('Filter by status: Unfinished');
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'All tasks' }),
    );
    expect(await screen.findByText('Buy milk')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Sort/ })).toBeOnTheScreen();
  });

  it('keeps the filter when it is not known if any are finished', async () => {
    serve({ projects: [house], areas: [home] });
    const serveOthers = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) =>
      /\/tasks\?.*limit=1$/.test(request.url)
        ? reply(400, { message: 'Not available' })
        : (serveOthers?.(request) ?? reply(404, {})),
    );
    await open('Projects', 'House, Not started, area Home');
    expect(
      await screen.findByRole('button', {
        name: 'Filter by status: Unfinished',
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('No unfinished tasks in this project.'),
    ).toBeOnTheScreen();
  });

  it('changes the area of a project, and returns it if saving fails', async () => {
    const saved = { ...house };
    serve({ projects: [saved], areas: [home, garden] });
    await open('Projects', 'House, Not started, area Home');
    await press('Area: Home');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Garden' }));
    await waitFor(() => expect(saved.areaId).toBe('r2'));

    await press('Area: Garden');
    const none = await screen.findByRole('radio', { name: 'None' });
    mockApi.mockResolvedValueOnce(reply(500));
    await fireEvent.press(none);
    expect(
      await screen.findByText("Couldn't update project area"),
    ).toBeOnTheScreen();
    expect(await screen.findByLabelText('Area: Garden')).toBeOnTheScreen();
  });

  it('changes the status and due date of a project', async () => {
    const saved: Project = { ...house, dueDate: '2000-07-03' };
    serve({ projects: [saved], areas: [home], tasks: [inHouse] });
    await open('Projects', /^House/);
    await press('Due date: 3 Jul 2000, overdue');
    await press('Clear');
    await waitFor(() => expect(saved.dueDate).toBeNull());

    await press('Status: Not started');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Done' }));
    await waitFor(() => expect(saved.status).toBe('done'));
  });

  it.each([
    {
      tab: 'Projects',
      row: 'House, Not started, area Home',
      other: 'Cottage, Not started, area Home',
    },
    { tab: 'Areas', row: 'Home', other: 'Cottage' },
  ])('renames in $tab, but never to nothing', async ({ tab, row, other }) => {
    const data = { projects: [{ ...house }], areas: [{ ...home }] };
    serve(data);
    await open(tab, row);
    const old = tab === 'Projects' ? 'House' : 'Home';
    const name = screen.getByLabelText('Name');
    await fireEvent.changeText(name, ' ');
    await fireEvent(name, 'blur');
    expect(await screen.findByDisplayValue(old)).toBeOnTheScreen();

    await fireEvent.changeText(name, 'Cottage ');
    await fireEvent(name, 'blur');
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect((tab === 'Projects' ? data.projects : data.areas)[0]?.name).toBe(
      'Cottage',
    );
    await act(() => router.back());
    expect(await screen.findByRole('button', { name: other })).toBeVisible();
  });

  it.each([
    {
      tab: 'Projects',
      row: 'House, Not started, area Home, has a description',
      item: 'project',
    },
    { tab: 'Areas', row: 'Home, has a description', item: 'area' },
  ])('edits the description in $tab', async ({ tab, row, item }) => {
    const project = { ...house, description: 'Oat' };
    const area = { ...home, description: 'Oat' };
    serve({ projects: [project], areas: [area] });
    await open(tab, row);
    const saved = item === 'project' ? project : area;
    const description = screen.getByLabelText('Description');
    expect(description).toHaveDisplayValue('Oat');
    await fireEvent.changeText(description, '- [ ] Paint\n');
    await fireEvent(description, 'blur');
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect(saved.description).toBe('- [ ] Paint\n');

    // Another device changes it.
    saved.description = 'Written on the web';
    await act(() => router.back());
    await press(row);
    expect(
      await screen.findByDisplayValue('Written on the web'),
    ).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Description'), ' ');
    await fireEvent(screen.getByLabelText('Description'), 'blur');
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect(saved.description).toBeNull();
  });

  it('keeps a name that could not be saved', async () => {
    const saved = { ...home };
    serve({ areas: [saved] });
    await open('Areas', 'Home');
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Cottage');
    mockApi.mockResolvedValueOnce(reply(400, { message: 'Not allowed' }));
    await act(() => router.back());
    expect(
      await screen.findByText("Couldn't update area name"),
    ).toBeOnTheScreen();
    expect(saved.name).toBe('Home');

    await press('Home');
    expect(await screen.findByDisplayValue('Cottage')).toBeOnTheScreen();
    await fireEvent(screen.getByLabelText('Name'), 'blur');
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect(saved.name).toBe('Cottage');
  });

  it('shows the projects and tasks in an area, and opens them', async () => {
    serve({
      projects: [
        house,
        { ...house, id: 'p2', name: 'Shed', areaId: 'r2' },
        { ...house, id: 'p3', name: 'Attic', archivedAt: time },
      ],
      areas: [home, garden],
      tasks: [inHouse],
    });
    await open('Areas', 'Home');
    expect(
      await screen.findByLabelText(
        'Buy milk, Next, In progress, project House',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Shed')).toBeNull();
    expect(screen.queryByText('Attic')).toBeNull();
    await press('House, Not started');
    expect(await screen.findByLabelText('Area: Home')).toBeOnTheScreen();
    await press('Buy milk, Next, In progress');
    expect(await screen.findByLabelText('Title')).toBeOnTheScreen();
  });

  it('archives and restores, and adds nothing to what is archived', async () => {
    serve({ projects: [{ ...house }], areas: [home] });
    await open('Projects', 'House, Not started, area Home');
    expect(
      await screen.findByText('No tasks in this project.'),
    ).toBeOnTheScreen();
    await press('Archive');
    await screen.findByRole('button', { name: 'Restore' });
    expect(screen.queryByRole('button', { name: 'New task' })).toBeNull();
    await press('Restore');
    expect(
      await screen.findByRole('button', { name: 'New task' }),
    ).toBeOnTheScreen();
  });
});

const chooseLayout = async (name: 'List' | 'Covers') =>
  fireEvent.press(await screen.findByRole('radio', { name }));

describe('books', () => {
  const garden: Area = { ...home, id: 'r2', name: 'Garden' };

  beforeEach(() => startSession('session'));

  it('shows each list, and describes a book in words', async () => {
    serve({
      areas: [home, garden],
      books: [
        {
          ...dune,
          author: 'Frank Herbert',
          status: 'read',
          rating: 4,
          finishDate: '2026-07-03',
          areaIds: ['r2', 'r1'],
        },
      ],
    });
    await openApp();
    await openPage('Books');
    expect(
      await screen.findByText("You're not reading anything."),
    ).toBeOnTheScreen();
    await openView('Read');
    await chooseLayout('List');
    expect(
      await screen.findByLabelText(
        'Dune, by Frank Herbert, Read, 4 stars, Finished 3 Jul 2026',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('1 book')).toBeOnTheScreen();
  });

  it('shows what is being read, and up to 6 books to read next', async () => {
    const waiting = Array.from({ length: 7 }, (_, index): Book => ({
      ...dune,
      id: `w${index}`,
      title: `Waiting ${index}`,
      status: 'want_to_read',
      areaIds: index === 3 ? ['r1'] : [],
    }));
    serve({
      areas: [home, garden],
      books: [
        { ...dune, startDate: '2026-07-01', areaIds: ['r2', 'r1'] },
        ...waiting,
      ],
    });
    await openApp();
    await openPage('Books');
    expect(
      await screen.findByLabelText('Dune, Reading, Started 1 Jul 2026'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Garden, Home')).toBeOnTheScreen();
    const upNext = within(await screen.findByLabelText('Up next'));
    expect(upNext.getAllByRole('button', { name: /^Waiting/ })).toHaveLength(6);

    await press('Filter by area: All areas');
    await fireEvent.press(await screen.findByRole('radio', { name: /^Home/ }));
    await waitFor(() =>
      expect(upNext.getAllByRole('button', { name: /^Waiting/ })).toHaveLength(
        1,
      ),
    );
    await press('Waiting 3');
    expect(await screen.findByDisplayValue('Waiting 3')).toBeOnTheScreen();
  });

  it('shows finished books as covers, by year, until the list is chosen', async () => {
    const read: Book = { ...dune, status: 'read' };
    serve({
      areas: [],
      books: [
        { ...read, rating: 1, finishDate: '2026-07-03' },
        { ...read, id: 'k2', title: 'Emma', finishDate: '2025-02-01' },
        { ...read, id: 'k3', title: 'Undated' },
      ],
    });
    await openApp();
    await openPage('Books');
    await openView('Read');
    expect(
      await screen.findByRole('button', { name: 'Dune, 1 star' }),
    ).toBeOnTheScreen();
    for (const name of ['2026', '2025', 'No date']) {
      expect(screen.getByRole('heading', { name })).toBeOnTheScreen();
    }
    expect(screen.getByText('3 books')).toBeOnTheScreen();

    await chooseLayout('List');
    expect(
      await screen.findByLabelText('Dune, Read, 1 star, Finished 3 Jul 2026'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('2026')).toBeNull();
    // Each view keeps what was chosen for it.
    await openView('Want to read');
    await chooseLayout('Covers');
    await openView('Read');
    expect(
      await screen.findByLabelText('Emma, Read, Finished 1 Feb 2025'),
    ).toBeOnTheScreen();
    await openView('Want to read');
    expect(screen.getByRole('radio', { name: 'Covers' })).toBeChecked();
  });

  it('remembers on the phone how each view shows its books', async () => {
    const stored = new Map([
      ['book-layout-read', 'list'],
      // Such as from a newer version of the app.
      ['book-layout-want_to_read', 'unknown'],
    ]);
    jest.mocked(SecureStore.getItem).mockImplementation((key) => {
      if (key === 'book-layout-archived') throw new Error('Cannot decrypt');
      return stored.get(key) ?? null;
    });
    try {
      serve({ areas: [], books: [{ ...dune, status: 'read' }] });
      await openApp();
      await openPage('Books');
      const list = () => screen.getByRole('radio', { name: 'List' });
      await openView('Archived');
      expect(list()).toBeChecked();
      await openView('Want to read');
      expect(list()).toBeChecked();
      await openView('Read');
      expect(list()).toBeChecked();

      await chooseLayout('Covers');
      expect(SecureStore.setItem).toHaveBeenCalledWith(
        'book-layout-read',
        'covers',
      );
    } finally {
      jest.mocked(SecureStore.getItem).mockReset().mockReturnValue(null);
    }
  });

  describe('with covers', () => {
    const cover: Cover = { id: 'c1', width: 400, height: 600, position: 50 };
    const books = ['c1', 'c2', 'c3'].map((id): Book => ({
      ...dune,
      id: `k-${id}`,
      title: `Book ${id}`,
      status: 'want_to_read',
      cover: { ...cover, id },
    }));
    /** What each picture in the covers on the screen is given. */
    const pictures = () =>
      screen
        .getAllByTestId('book-cover', { includeHiddenElements: true })
        .flatMap((element) =>
          element.queryAll((child) => 'cachePolicy' in child.props),
        );
    let saved: string[];
    let asked: string[][];
    beforeEach(() => {
      saved = [];
      asked = [];
      jest
        .mocked(Picture.getCachePathAsync)
        .mockImplementation(async (key) =>
          saved.includes(key) ? `/cache/${key}` : null,
        );
      serve({ books });
      const answer = mockApi.getMockImplementation()!;
      mockApi.mockImplementation(async (request) => {
        const { pathname, searchParams } = new URL(request.url);
        if (pathname !== '/covers/links') return answer(request);
        const ids = searchParams.getAll('ids');
        asked.push(ids);
        return reply(200, {
          items: ids.map((id) => ({
            id,
            expiresAt: time,
            thumbnailUrl: `https://storage.test/${id}/thumbnail`,
          })),
        });
      });
    });
    const openBooks = async () => {
      await openApp();
      await openPage('Books');
      await openView('Want to read');
      await screen.findByLabelText('Book c1, Want to read');
    };

    it('asks for links only to those not on the phone, together', async () => {
      saved = ['cover-c2'];
      await openBooks();
      await waitFor(() => expect(pictures()).toHaveLength(3));
      expect(asked).toEqual([['c1', 'c3']]);
      expect(pictures().map(({ props }) => props.source)).toEqual([
        { uri: 'https://storage.test/c1/thumbnail', cacheKey: 'cover-c1' },
        { uri: 'https://saved.invalid/c2', cacheKey: 'cover-c2' },
        { uri: 'https://storage.test/c3/thumbnail', cacheKey: 'cover-c3' },
      ]);
      expect(pictures()[0]?.props.cachePolicy).toBe('disk');
    });

    it('asks for a link when the phone has deleted its copy', async () => {
      saved = ['cover-c1', 'cover-c2', 'cover-c3'];
      await openBooks();
      await waitFor(() => expect(pictures()).toHaveLength(3));
      expect(asked).toEqual([]);
      await fireEvent(pictures()[1]!, 'error');
      await waitFor(() => expect(asked).toEqual([['c2']]));
    });

    it('draws a cover that the phone does not have without a connection', async () => {
      saved = ['cover-c1'];
      const answer = mockApi.getMockImplementation()!;
      mockApi.mockImplementation(async (request) => {
        if (request.url.includes('/covers/')) {
          throw new TypeError('Network request failed');
        }
        return answer(request);
      });
      await openBooks();
      // Once in the cover and once beside it.
      await waitFor(
        () =>
          expect(
            screen.getAllByText('Book c2', { includeHiddenElements: true }),
          ).toHaveLength(2),
        { timeout: 4000 },
      );
      expect(pictures()).toHaveLength(1);
    });
  });

  it('copes with a status and rating added after the app was built', async () => {
    const newer = { status: 'paused', rating: 9 } as unknown as Book;
    serve({ areas: [home], books: [{ ...dune, ...newer, areaIds: ['r1'] }] });
    await openApp();
    await openPage('Areas');
    await press('Home');
    await press('Dune');
    const status = within(await screen.findByLabelText('Status'));
    for (const choice of status.getAllByRole('radio')) {
      expect(choice).not.toBeChecked();
    }
    expect(
      screen.getByText('Rate this book', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  });

  it('adds a book, leaving the dates that the API fills in', async () => {
    const books: Book[] = [];
    serve({ areas: [home, garden], books });
    await openApp();
    await openPage('Books');
    await openView('Read');
    await press('New book');
    await fireEvent.changeText(await screen.findByLabelText('Title'), 'Emma');
    await press('Fill it in myself');
    await fireEvent.changeText(screen.getByLabelText('Author'), 'Jane Austen ');
    expect(screen.getByLabelText('Title')).toHaveDisplayValue('Emma');
    expect(screen.getByLabelText('Finished: Today')).toBeOnTheScreen();
    await press('Rating: none');
    await fireEvent.press(
      await screen.findByRole('radio', { name: '5 stars' }),
    );
    await press('Areas: none');
    for (const name of ['Home', 'Garden']) {
      await fireEvent.press(await screen.findByRole('checkbox', { name }));
    }
    await press('Done');
    expect(
      await screen.findByLabelText('Areas: Garden, Home'),
    ).toBeOnTheScreen();
    await press('Create');

    const sent = createdBodies[0];
    expect(await screen.findByLabelText(/^Emma, by Jane/)).toBeOnTheScreen();
    // Null would mean that no date is wanted.
    expect(sent).not.toHaveProperty('finishDate');
    expect(books[0]).toMatchObject({
      author: 'Jane Austen',
      status: 'read',
      rating: 5,
      areaIds: ['r1', 'r2'],
    });
  });

  it('saves several areas together, and returns them if saving fails', async () => {
    const saved = { ...dune, areaIds: ['r1'] };
    serve({ areas: [home, garden], books: [saved] });
    await openApp();
    await openPage('Books');
    await press('Dune, Reading');
    await press('Areas: Home');
    await fireEvent.press(
      await screen.findByRole('checkbox', { name: 'Garden' }),
    );
    expect(saved.areaIds).toEqual(['r1']);
    await press('Done');
    await waitFor(() => expect(saved.areaIds).toEqual(['r1', 'r2']));

    await press('Areas: Garden, Home');
    await fireEvent.press(
      await screen.findByRole('checkbox', { name: 'Home' }),
    );
    mockApi.mockResolvedValueOnce(reply(500));
    await press('Done');
    expect(
      await screen.findByText("Couldn't update book areas"),
    ).toBeOnTheScreen();
    expect(
      await screen.findByLabelText('Areas: Garden, Home'),
    ).toBeOnTheScreen();
  });

  it('opens the area of a book, and asks which if it has several', async () => {
    const saved = { ...dune, areaIds: ['r1'] };
    serve({ areas: [home, garden], books: [saved] });
    await openApp();
    await openPage('Books');
    await press('Dune, Reading');
    await press('Open Home');
    expect(await screen.findByDisplayValue('Home')).toBeOnTheScreen();
    await act(() => router.back());

    await press('Areas: Home');
    await fireEvent.press(
      await screen.findByRole('checkbox', { name: 'Garden' }),
    );
    await press('Done');
    await press('Open an area');
    await press('Open Garden');
    expect(await screen.findByDisplayValue('Garden')).toBeOnTheScreen();
  });

  it('allows the author to be removed, but not the title', async () => {
    const saved: Book = { ...dune, author: 'Frank Herbert' };
    serve({ books: [saved] });
    await openApp();
    await openPage('Books');
    await press('Dune, by Frank Herbert, Reading');
    // Only a book that has been read has one.
    expect(await screen.findByLabelText('Started: none')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Finished/)).toBeNull();
    // Both wrap, but neither can hold a line break, which could be pasted.
    for (const label of ['Author', 'Title']) {
      const input = screen.getByLabelText(label);
      await fireEvent.changeText(input, 'One\nTwo');
      expect(input).toHaveDisplayValue('One Two');
      await fireEvent.changeText(input, ' ');
      await fireEvent(input, 'blur');
    }
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect(saved).toMatchObject({ title: 'Dune', author: null });
  });

  it('shows the books in an area, and starts new ones there', async () => {
    serve({
      areas: [home],
      books: [
        { ...dune, areaIds: ['r1'] },
        { ...dune, id: 'k2', title: 'Emma' },
      ],
    });
    await openApp();
    await openPage('Areas');
    await press('Home');
    expect(await screen.findByLabelText('Dune, Reading')).toBeOnTheScreen();
    expect(screen.queryByText('Emma')).toBeNull();
    await press('New book');
    await press('Fill it in myself');
    expect(await screen.findByLabelText('Areas: Home')).toBeOnTheScreen();
    expect(screen.getByLabelText('Status: Want to read')).toBeOnTheScreen();
  });

  it('shows every list without a connection, but does not edit its text', async () => {
    serve({
      areas: [home],
      books: [
        { ...dune, status: 'read', areaIds: ['r1'] },
        { ...dune, id: 'k2', title: 'Emma', archivedAt: time },
      ],
    });
    const app = await openApp();
    await waitFor(
      () => {
        for (const text of ['Dune', 'Emma', 'Home']) {
          expect(mockSaved).toContain(text);
        }
      },
      { timeout: 5000 },
    );
    await app.unmount();
    mockSaved = (mockSaved ?? '').replace(
      /"dataUpdatedAt":(\d+)/g,
      (_, updated) => `"dataUpdatedAt":${Number(updated) - 3_600_000}`,
    );
    mockApi.mockRejectedValue(new TypeError('Network request failed'));

    await openApp();
    await openPage('Books');
    await openView('Archived');
    expect(await screen.findByText('Emma')).toBeOnTheScreen();
    await openView('Read');
    await press('Dune');
    for (const label of ['Title', 'Author', 'Description']) {
      expect((await screen.findByLabelText(label)).props.editable).toBe(false);
    }
    await act(() => router.back());
    await openPage('Areas');
    await press('Home');
    expect(await screen.findByLabelText('Dune, Read')).toBeOnTheScreen();
  });
});

describe('notes', () => {
  /** How many times every active note was loaded, for the saved copy. */
  const copiesLoaded = () =>
    mockApi.mock.calls.filter(([{ url }]) => {
      const { pathname, searchParams } = new URL(url);
      return pathname === '/notes' && !searchParams.has('limit');
    }).length;

  beforeEach(() => startSession('session'));

  it('describes notes in words, and finds those that are not filed', async () => {
    serve({
      areas: [home],
      projects: [house],
      notes: [
        { ...paint, projectId: 'p1', areaId: 'r1', description: 'Blue' },
        { ...paint, id: 'n2', title: 'Idea' },
      ],
    });
    await openApp();
    await openPage('Notes');
    expect(
      await screen.findByLabelText(
        /^Paint colours, project House, area Home, Updated 1 Jul 2026.*, has a description$/,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('2 notes')).toBeOnTheScreen();
    await press('Filter by project: All projects');
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'No project, 1' }),
    );
    expect(await screen.findByText('1 note')).toBeOnTheScreen();
    expect(screen.getByText('Idea')).toBeOnTheScreen();
    expect(screen.queryByText('Paint colours')).toBeNull();
  });

  it('starts a note in the project on screen, which sets its area', async () => {
    const notes: Note[] = [];
    serve({ areas: [home], projects: [house], notes });
    await openApp();
    await openPage('Projects');
    await press('House, Not started, area Home');
    expect(
      await screen.findByText('No notes in this project.'),
    ).toBeOnTheScreen();
    await press('New note');
    await fireEvent.changeText(await screen.findByLabelText('Title'), 'Paint');
    expect(screen.getByLabelText('Project: House')).toBeOnTheScreen();
    expect(screen.getByLabelText('Area: Home')).toBeDisabled();
    await press('Create');
    expect(await screen.findByLabelText(/^Paint, Updated/)).toBeOnTheScreen();
    expect(notes[0]).toMatchObject({
      title: 'Paint',
      projectId: 'p1',
      areaId: null,
    });
  });

  it('opens the project of a note, and the area of that project', async () => {
    serve({
      areas: [home],
      projects: [house],
      notes: [{ ...paint, projectId: 'p1', areaId: 'r1' }],
    });
    await openApp();
    await openPage('Notes');
    await fireEvent.press(await screen.findByLabelText(/^Paint colours, /));
    await press('Open House');
    expect(
      await screen.findByText('No tasks in this project.'),
    ).toBeOnTheScreen();
    await press('Open Home');
    expect(await screen.findByText('No tasks in this area.')).toBeOnTheScreen();
  });

  it('saves text without loading every note again', async () => {
    const saved = { ...paint };
    serve({ notes: [{ ...paint, id: 'n2', title: 'Idea' }, saved] });
    await openApp();
    await openPage('Notes');
    await fireEvent.press(await screen.findByLabelText(/^Paint colours/));
    const title = await screen.findByLabelText('Title');
    await waitFor(() => expect(title.props.editable).toBe(true));
    const before = copiesLoaded();
    expect(before).toBeGreaterThan(0);
    await fireEvent.changeText(title, 'Wall colours');
    await fireEvent(title, 'blur');
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect(saved.title).toBe('Wall colours');
    // Longer than the wait before lists are loaded ahead.
    await act(() => jest.advanceTimersByTimeAsync(5000));
    expect(copiesLoaded()).toBe(before);
    // The copy has the new text, although nothing loaded it.
    const { clientState } = JSON.parse(mockSaved ?? '') as {
      clientState: {
        queries: { queryKey: unknown; state: { data: Note[] } }[];
      };
    };
    const copy = clientState.queries.find(
      ({ queryKey }) =>
        JSON.stringify(queryKey) === '["notes",{"view":"active"}]',
    );
    expect(copy?.state.data.map((note) => note.title)).toEqual([
      'Wall colours',
      'Idea',
    ]);
  });

  it('shows active notes without a connection, but not archived ones', async () => {
    serve({
      areas: [home],
      notes: [
        { ...paint, areaId: 'r1', description: 'Blue' },
        { ...paint, id: 'n2', title: 'Old idea', archivedAt: time },
      ],
    });
    const app = await openApp();
    await waitFor(
      () => {
        for (const text of ['Paint colours', 'Home']) {
          expect(mockSaved).toContain(text);
        }
      },
      { timeout: 5000 },
    );
    await app.unmount();
    mockSaved = (mockSaved ?? '').replace(
      /"dataUpdatedAt":(\d+)/g,
      (_, updated) => `"dataUpdatedAt":${Number(updated) - 3_600_000}`,
    );
    mockApi.mockRejectedValue(new TypeError('Network request failed'));

    await openApp();
    await openPage('Areas');
    await press('Home');
    await fireEvent.press(await screen.findByLabelText(/^Paint colours/));
    expect(await screen.findByDisplayValue('Blue')).toBeOnTheScreen();
    for (const label of ['Title', 'Description']) {
      expect(screen.getByLabelText(label).props.editable).toBe(false);
    }
    for (let screens = 0; screens < 3; screens++) {
      await act(() => router.back());
    }
    await openPage('Notes');
    await openView('Archived');
    expect(
      await screen.findByText(
        'Could not load your notes',
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();
  });
});

describe('birthdays', () => {
  const inDays = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return fromDate(date);
  };

  beforeEach(() => startSession('session'));

  it('describes birthdays in words, in each view', async () => {
    serve({
      birthdays: [
        { ...ada, nextDate: inDays(5), nextAge: 37 },
        { ...ada, id: 'd2', name: 'Ben', year: null, archivedAt: time },
      ],
    });
    await openApp();
    await openPage('Birthdays');
    expect(
      await screen.findByRole('button', {
        name: 'Ada, 3 Jul 1990, In 5 days, turning 37',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('1 birthday')).toBeOnTheScreen();
    await openView('Archived');
    expect(
      await screen.findByRole('button', { name: /^Ben, 3 Jul, In/ }),
    ).toBeOnTheScreen();
  });

  it('adds a birthday, without needing a year', async () => {
    const birthdays: Birthday[] = [];
    serve({ birthdays });
    await openApp();
    await openPage('Birthdays');
    expect(await screen.findByText('No birthdays yet.')).toBeOnTheScreen();
    await press('New birthday');
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Cleo');
    await fireEvent.changeText(screen.getByLabelText('Day'), '29');
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
    await press('Month: none');
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'February' }),
    );
    await press('Create');
    expect(
      await screen.findByRole('button', { name: /^Cleo, 29 Feb,/ }),
    ).toBeOnTheScreen();
    expect(birthdays[0]).toMatchObject({ day: 29, month: 2, year: null });
  });

  it('changes a birthday, and keeps what was typed if saving fails', async () => {
    const birthdays = [{ ...ada }];
    serve({ birthdays });
    await openApp();
    await openPage('Birthdays');
    await fireEvent.press(await screen.findByLabelText(/^Ada/));
    const day = await screen.findByDisplayValue('3');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await fireEvent.changeText(day, '31');
    mockApi.mockResolvedValueOnce(
      reply(400, {
        message: 'Validation failed',
        fields: [{ field: 'day', messages: ['This date does not exist'] }],
      }),
    );
    await press('Save');
    expect(
      await screen.findByText('This date does not exist'),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByDisplayValue('31'), '4');
    await press('Save');
    expect(
      await screen.findByRole('button', { name: /^Ada, 4 Jul 1990/ }),
    ).toBeOnTheScreen();
    expect(birthdays[0]).toMatchObject({ name: 'Ada', day: 4, year: 1990 });
  });

  it('asks before discarding changes', async () => {
    serve({ birthdays: [{ ...ada }] });
    await openApp();
    await openPage('Birthdays');
    await fireEvent.press(await screen.findByLabelText(/^Ada/));
    await fireEvent.changeText(await screen.findByDisplayValue('Ada'), 'Eve');
    await act(() => router.back());
    expect(await screen.findByText('Discard your changes?')).toBeOnTheScreen();
  });

  it('archives and restores', async () => {
    serve({ birthdays: [{ ...ada }] });
    await openApp();
    await openPage('Birthdays');
    await fireEvent.press(await screen.findByLabelText(/^Ada/));
    await press('Archive');
    await press('Restore');
    expect(
      await screen.findByRole('button', { name: 'Archive' }),
    ).toBeOnTheScreen();
  });

  it('shows both views without a connection, but changes nothing', async () => {
    serve({
      birthdays: [
        { ...ada, nextDate: inDays(-1) },
        { ...ada, id: 'd2', name: 'Ben', archivedAt: time },
      ],
    });
    const app = await openApp();
    await waitFor(() => expect(mockSaved).toContain('Ben'), { timeout: 5000 });
    await app.unmount();
    mockSaved = (mockSaved ?? '').replace(
      /"dataUpdatedAt":(\d+)/g,
      (_, updated) => `"dataUpdatedAt":${Number(updated) - 3_600_000}`,
    );
    mockApi.mockRejectedValue(new TypeError('Network request failed'));

    await openApp();
    await openPage('Birthdays');
    // Only the API works out the one after a birthday that has passed.
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Ada, 3 Jul 1990' }),
    );
    expect(await screen.findByDisplayValue('Ada')).toBeOnTheScreen();
    expect(screen.getByLabelText('Name').props.editable).toBe(false);
    expect(screen.getByRole('button', { name: 'Month: July' })).toBeDisabled();
    await act(() => router.back());
    await openView('Archived');
    expect(await screen.findByLabelText(/^Ben/)).toBeOnTheScreen();
  });
});

/** A habit in the stand-in for the API, with the total of each day. */
type SavedHabit = { habit: Habit; totals: Record<string, number> };

const savedHabit = (
  changes: Partial<Habit> = {},
  totals: Record<string, number> = {},
): SavedHabit => ({
  habit: {
    id: 'h1',
    name: 'Stretch',
    reason: null,
    unit: null,
    step: 1,
    targetAmount: 2,
    targetPeriod: 'day',
    startedOn: '2026-01-01',
    pausedOn: null,
    // Worked out each time it is asked for.
    progress: {} as Habit['progress'],
    archivedAt: null,
    createdAt: time,
    updatedAt: time,
    ...changes,
  },
  totals,
});

/**
 * Answers like the API, keeping changes to these habits. The real rules for
 * streaks are the API's, so there is a streak of 3 whenever a target is met.
 */
function serveHabits(...saved: SavedHabit[]) {
  const describe = ({ habit, totals }: SavedHabit): Habit => {
    const date = today();
    const week = weekOf(date);
    const { targetPeriod: period, targetAmount: target } = habit;
    const amount = (period === 'day' ? [date] : week).reduce(
      (total, day) => total + (totals[day] ?? 0),
      0,
    );
    const isMet = amount >= target;
    const todayAmount = totals[date] ?? 0;
    return {
      ...habit,
      progress: {
        date,
        todayAmount,
        nextAmount: nextOf(habit, todayAmount, isMet && todayAmount > 0),
        current: {
          period,
          startsOn: period === 'day' ? date : (week[0] ?? date),
          endsOn: period === 'day' ? date : (week[6] ?? date),
          amount,
          target,
          share: Math.min(1, amount / target),
          state: isMet ? 'met' : 'open',
        },
        daysLeft: 1,
        isNeededToday: false,
        streak: isMet ? 3 : 0,
        bestStreak: 5,
        consistency: 0.83,
        total: Object.values(totals).reduce((a, b) => a + b, 0),
      },
    };
  };
  const nextOf = ({ step }: Habit, amount: number, isOver: boolean) =>
    isOver ? 0 : amount + step;
  const dayOf = ({ habit, totals }: SavedHabit, date: string): HabitDay => {
    const amount = totals[date] ?? 0;
    const share =
      habit.targetPeriod === 'day'
        ? Math.min(1, amount / habit.targetAmount)
        : Number(amount > 0);
    return {
      date,
      amount,
      share,
      nextAmount: nextOf(habit, amount, share >= 1),
      isPaused: false,
      canRecord: date >= habit.startedOn && date <= today(),
    };
  };
  mockApi.mockImplementation(async (request) => {
    const { pathname, searchParams } = new URL(request.url);
    const [, collection, id, step, date] = pathname.split('/');
    if (pathname === '/auth/me') return reply(200, owner);
    if (collection === 'calendar') return reply(200, calendar);
    if (collection !== 'habits') return reply(200, { items: [], total: 0 });
    if (!id && request.method === 'POST') {
      const created = savedHabit((await request.json()) as Habit);
      saved.push(created);
      return reply(201, describe(created));
    }
    if (!id) return reply(200, { items: saved.map(describe) });
    const daysOf = (entry: SavedHabit) => ({
      habitId: entry.habit.id,
      days: datesBetween(searchParams).map((day) => dayOf(entry, day)),
      results: [],
    });
    if (id === 'days') {
      const active = saved.filter(({ habit }) => habit.archivedAt === null);
      return reply(200, { items: active.map(daysOf) });
    }
    if (id === 'history') {
      const length = Number(searchParams.get('weeks'));
      const weeks = Array.from(
        { length },
        (_, index) => weekOf(today(), index - length)[0] ?? '',
      );
      return reply(200, {
        consistency: 0.75,
        previousConsistency: 0.71,
        weeks: weeks.map((startsOn) => ({ startsOn, consistency: 0.75 })),
        habits: saved.map(({ habit }) => ({
          habitId: habit.id,
          consistency: 0.75,
          spans: weeks.map((startsOn, index) => ({
            startsOn,
            endsOn: startsOn,
            share: index === 0 ? null : 0.75,
            isCurrent: false,
            isPaused: index === 0,
          })),
        })),
      });
    }
    const found = saved.find(({ habit }) => habit.id === id);
    if (!found) return reply(404, { message: 'Habit not found' });
    const { habit, totals } = found;
    if (step === 'days' && request.method === 'GET') {
      return reply(200, daysOf(found));
    }
    if (step === 'history') {
      const { current } = describe(found).progress;
      const earlier = {
        ...current,
        startsOn: inDays(-1),
        endsOn: inDays(-1),
        amount: 1,
        state: 'missed',
      };
      return reply(200, { results: [earlier, current] });
    }
    if (request.method === 'PATCH') {
      Object.assign(habit, await request.json());
    } else if (step === 'archive') habit.archivedAt = time;
    else if (step === 'restore') habit.archivedAt = null;
    else if (date && request.method === 'PUT') {
      totals[date] = ((await request.json()) as { amount: number }).amount;
    } else if (step === 'pause') habit.pausedOn = today();
    else if (step === 'resume') habit.pausedOn = null;
    return reply(200, describe(found));
  });
}

function datesBetween(searchParams: URLSearchParams) {
  const dates: string[] = [];
  const day = new Date(`${searchParams.get('from')}T12:00`);
  const last = searchParams.get('to') ?? '';
  while (fromDate(day) <= last) {
    dates.push(fromDate(day));
    day.setDate(day.getDate() + 1);
  }
  return dates;
}

describe('habits', () => {
  const run = (changes: Partial<Habit> = {}) =>
    savedHabit(
      {
        id: 'h2',
        name: 'Run',
        unit: 'km',
        step: 5,
        targetAmount: 7.5,
        targetPeriod: 'week',
        ...changes,
      },
      { [today()]: 2.25 },
    );
  const offline = () =>
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
  const todayIs = (name: string, result: string) =>
    `${name}, ${formatToday(today())}: ${result}`;

  beforeEach(() => startSession('session'));

  it('describes habits in groups, with paused ones last', async () => {
    serveHabits(
      savedHabit({ id: 'h3', name: 'Paint', pausedOn: '2026-07-03' }),
      savedHabit(),
      run(),
      savedHabit({ id: 'h4', name: 'Read', archivedAt: time }),
    );
    await openApp();
    await openPage('Habits');
    expect(
      await screen.findByText('0 of 2 targets met so far.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        'Stretch, Twice a day, 0 of 2 today, streak None, consistency 83%',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(/^Run, 7.5 km a week, 2.25 of 7.5 km this week/),
    ).toBeOnTheScreen();
    expect(
      screen.getAllByRole('heading').map(({ children }) => children[0]),
    ).toEqual(expect.arrayContaining(['Every day', 'Every week', 'Paused']));
    expect(screen.queryByText('Read')).toBeNull();
    await openView('Archived');
    expect(
      await screen.findByLabelText('Read, Twice a day. Best streak: 5 days.'),
    ).toBeOnTheScreen();
  });

  it('does a habit until its target is met, and Undo returns the total', async () => {
    const stretch = savedHabit();
    serveHabits(stretch);
    await openApp();
    await openPage('Habits');
    await press('Add one: Stretch');
    expect(await screen.findByText('1 of 2 today')).toBeOnTheScreen();
    expect(screen.queryByText(/: target met/)).toBeNull();
    expect(performAndroidHapticsAsync).not.toHaveBeenCalled();
    await press('Add one: Stretch');
    expect(
      await screen.findByText('Stretch: target met, 3 days in a row'),
    ).toBeOnTheScreen();
    expect(
      await screen.findByText(
        '1 of 1 target met so far. Your longest daily streak is Stretch, at 3 days.',
      ),
    ).toBeOnTheScreen();
    await press('Undo');
    expect(await screen.findByText('1 of 2 today')).toBeOnTheScreen();
    expect(stretch.totals).toEqual({ [today()]: 1 });
    // Only for meeting the target, not for Undo.
    expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(1);
  });

  it('fills in a day of an earlier week', async () => {
    const stretch = savedHabit({ targetAmount: 1 });
    serveHabits(stretch);
    await openApp();
    await openPage('Habits');
    expect(
      await screen.findByRole('button', { name: 'Next week' }),
    ).toBeDisabled();
    await press('Previous week');
    const [monday = ''] = weekOf(today(), -1);
    await press(`Stretch, ${formatToday(monday)}: nothing`);
    expect(
      await screen.findByRole('button', {
        name: `Stretch, ${formatToday(monday)}: done`,
      }),
    ).toBeOnTheScreen();
    expect(stretch.totals).toEqual({ [monday]: 1 });
  });

  it('cannot go to a week before every habit started', async () => {
    serveHabits(savedHabit({ startedOn: today() }));
    await openApp();
    await openPage('Habits');
    expect(
      await screen.findByRole('button', { name: 'Previous week' }),
    ).toBeDisabled();
  });

  it('asks how much was done of an amount', async () => {
    const saved = run();
    serveHabits(saved);
    await openApp();
    await openPage('Habits');
    await press(todayIs('Run', '2.25 km'));
    const field = await screen.findByLabelText('How much (km)');
    expect(field.props.value).toBe('2.25');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await press('More');
    expect(screen.getByLabelText('How much (km)').props.value).toBe('7.25');
    await fireEvent.changeText(screen.getByLabelText('How much (km)'), '4,5');
    await press('Save');
    expect(
      await screen.findByRole('button', { name: todayIs('Run', '4.5 km') }),
    ).toBeOnTheScreen();
    expect(saved.totals).toEqual({ [today()]: 4.5 });
  });

  it('resumes a habit, which can be undone', async () => {
    const paused = savedHabit({ pausedOn: '2026-07-03' });
    serveHabits(paused);
    await openApp();
    await openPage('Habits');
    await press('Resume: Stretch');
    expect(await screen.findByText('Every day')).toBeOnTheScreen();
    await press('Undo');
    expect(await screen.findByText('Paused')).toBeOnTheScreen();
  });

  it('opens a habit, with its results and a month of days', async () => {
    const stretch = savedHabit({ reason: 'My back' }, { [inDays(-1)]: 1 });
    serveHabits(stretch);
    await openApp();
    await openPage('Habits');
    await fireEvent.press(await screen.findByLabelText(/^Stretch, Twice/));
    expect(await screen.findByText('My back')).toBeOnTheScreen();
    expect(screen.getByLabelText('Best streak: 5 days')).toBeOnTheScreen();
    expect(screen.getByLabelText('Times done: 1')).toBeOnTheScreen();

    const chart = await screen.findByLabelText('The last 2 days');
    const valueOf = () =>
      (
        screen.getByLabelText('The last 2 days').props.accessibilityValue as {
          text: string;
        }
      ).text;
    expect(valueOf()).toBe(`0 of 2, ${formatToday(today())}, so far`);
    await fireEvent(chart, 'layout', {
      nativeEvent: { layout: { width: 200 } },
    });
    await fireEvent(chart, 'responderGrant', {
      nativeEvent: { locationX: 20 },
    });
    expect(valueOf()).toBe(`1 of 2, ${formatToday(inDays(-1))}`);
    await fireEvent(chart, 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
    expect(valueOf()).toMatch(/^0 of 2/);

    await press(todayIs('Stretch', 'nothing'));
    expect(await screen.findByLabelText('Times done: 2')).toBeOnTheScreen();
    await press('Add one');
    expect(await screen.findByLabelText('Streak: 3 days')).toBeOnTheScreen();
    await press('Undo today');
    expect(await screen.findByLabelText('Streak: None')).toBeOnTheScreen();
    expect(stretch.totals[today()]).toBe(0);
  });

  it('pauses from the menu, which can be undone, and resumes', async () => {
    serveHabits(savedHabit());
    await openApp('/habits/h1');
    await press('More');
    await press('Pause');
    expect(await screen.findByText(/^Paused since/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Add one' })).toBeNull();
    await press('Undo');
    await screen.findByRole('button', { name: 'Add one' });
    await press('More');
    await press('Pause');
    await press('Resume');
    expect(
      await screen.findByRole('button', { name: 'Add one' }),
    ).toBeOnTheScreen();
  });

  it('changes the target, after saying what that does', async () => {
    const saved = run();
    serveHabits(saved);
    await openApp('/habits/h2');
    await press('Edit');
    expect(await screen.findByDisplayValue('km')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^What to count/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Target'), '10');
    expect(
      screen.getByText(/^The new target counts from this week/),
    ).toBeOnTheScreen();
    await press('Save');
    expect(await screen.findByText('10 km a week')).toBeOnTheScreen();
    expect(saved.habit).toMatchObject({ targetAmount: 10, step: 5 });
  });

  it('asks before discarding changes', async () => {
    serveHabits(savedHabit());
    await openApp('/habits/h1');
    await press('Edit');
    await fireEvent.changeText(await screen.findByDisplayValue('Stretch'), '');
    await act(() => router.back());
    expect(await screen.findByText('Discard your changes?')).toBeOnTheScreen();
  });

  it('records nothing more once archived, until it is restored', async () => {
    serveHabits(savedHabit());
    await openApp('/habits/h1');
    await press('Archive');
    await screen.findByRole('button', { name: 'Restore' });
    expect(screen.queryByRole('button', { name: 'Add one' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(
      await screen.findByRole('button', {
        name: todayIs('Stretch', 'nothing'),
      }),
    ).toBeDisabled();
    await press('Restore');
    expect(
      await screen.findByRole('button', { name: 'Add one' }),
    ).toBeOnTheScreen();
  });

  it('says when a habit does not exist', async () => {
    serveHabits();
    await openApp('/habits/h1');
    expect(await screen.findAllByText('Habit not found')).not.toHaveLength(0);
  });

  it('shows how consistent habits were, over the chosen time', async () => {
    serveHabits(
      savedHabit(),
      savedHabit({ id: 'h4', name: 'Read', archivedAt: time }),
    );
    await openApp();
    await openPage('Habits');
    await openView('History');
    expect(
      await screen.findByText(
        'consistent over the last 12 weeks, up 4 points on the 12 weeks before',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Daily and weekly habits, week by week').props
        .accessibilityValue,
    ).toEqual({ text: expect.stringMatching(/^75%, Week of/) });
    expect(screen.getAllByTestId('span')).toHaveLength(12);
    expect(screen.queryByLabelText(/^Read/)).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Year' }));
    expect(
      await screen.findByText(/^consistent over the last year/),
    ).toBeOnTheScreen();
    expect(screen.getAllByTestId('span')).toHaveLength(52);

    // Another can still be chosen after one cannot be loaded.
    offline();
    await fireEvent.press(screen.getByRole('radio', { name: '6 months' }));
    expect(
      await screen.findByText(
        'Could not load your history',
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: '12 weeks' }));
    await press(
      'Stretch, Twice a day, Consistency 75%, Streak now None, Best streak 5 days',
    );
    expect(await screen.findByLabelText('Times done: 0')).toBeOnTheScreen();
  });

  it('shows habits on the homepage, except paused ones', async () => {
    const stretch = savedHabit();
    serveHabits(
      stretch,
      run(),
      savedHabit({ id: 'h3', name: 'Paint', pausedOn: '2026-07-03' }),
      savedHabit({ id: 'h4', name: 'Read', archivedAt: time }),
      savedHabit(
        { id: 'h5', name: 'Floss', targetAmount: 1 },
        { [today()]: 1 },
      ),
    );
    await openApp('/');
    expect(
      await screen.findByText('Nothing is due today. One daily habit is left.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Stretch, 0 of 2 today' }),
    ).toBeOnTheScreen();
    // The tick shows it, so only a screen reader says that it is done.
    expect(
      screen.getByRole('button', { name: 'Floss, Done' }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Done')).toBeNull();
    expect(screen.queryByText('Paint')).toBeNull();
    expect(screen.queryByText('Read')).toBeNull();
    await press('Add one: Stretch');
    await press('Stretch, 1 of 2 today');
    await press('Add one');
    expect(
      await screen.findByText('Stretch: target met, 3 days in a row'),
    ).toBeOnTheScreen();
    await act(() => router.back());
    expect(await screen.findByText('Nothing is due today.')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Undo today: Stretch' }),
    ).toBeOnTheScreen();
    await openPage('Habits');
    expect(screen).toHavePathname('/habits');
  });

  it('adds a habit that counts an amount', async () => {
    serveHabits();
    await openApp();
    await openPage('Habits');
    expect(await screen.findByText('No habits yet.')).toBeOnTheScreen();
    await press('New habit');
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Swim');
    await press('What to count: Times done');
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'An amount' }),
    );
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Target'), '1,5');
    await fireEvent.changeText(screen.getByLabelText('Unit'), 'km');
    await press('How often: a day');
    await fireEvent.press(await screen.findByRole('radio', { name: 'a week' }));
    expect(
      screen.getByText(
        '1.5 km a week. Any days will do. Your streak counts weeks in a row.',
      ),
    ).toBeOnTheScreen();
    await press('Create');
    expect(
      await screen.findByLabelText(/^Swim, 1.5 km a week, 0 of 1.5 km/),
    ).toBeOnTheScreen();
  });

  it('keeps what was typed when creating fails, and sends the same ID', async () => {
    const stretch = savedHabit();
    serveHabits(stretch);
    await openApp();
    await openPage('Habits');
    await press('New habit');
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Swim');
    const answer = mockApi.getMockImplementation();
    const sentIds: string[] = [];
    mockApi.mockImplementation(async (request) => {
      if (request.method === 'POST') {
        sentIds.push(((await request.clone().json()) as Habit).id);
        if (sentIds.length === 1) return reply(500);
      }
      return answer?.(request) ?? reply(500);
    });
    await press('Create');
    expect(await screen.findByText("Couldn't create habit")).toBeOnTheScreen();
    await press('Create');
    expect(await screen.findByLabelText(/^Swim, Every day/)).toBeOnTheScreen();
    expect(sentIds).toHaveLength(2);
    expect(new Set(sentIds).size).toBe(1);
  });

  it.each([
    ['earlier today', 0, true],
    ['yesterday', -1, false],
  ])(
    'without a connection, shows a copy from %s only that day',
    async (_, offset, isShown) => {
      serveHabits(savedHabit());
      const app = await openApp();
      await waitFor(
        () => {
          expect(mockSaved).toContain('Stretch');
          expect(mockSaved).toContain('canRecord');
        },
        { timeout: 5000 },
      );
      await app.unmount();
      const loadedAt = new Date().setHours(0, 0, 0, 0) + offset;
      mockSaved = (mockSaved ?? '').replace(
        /"dataUpdatedAt":\d+/g,
        `"dataUpdatedAt":${loadedAt}`,
      );
      offline();

      await openApp('/');
      expect(
        await screen.findByText(/^Nothing is due today\./),
      ).toBeOnTheScreen();
      await waitFor(
        () => {
          expect(screen.queryByLabelText('Loading your habits')).toBeNull();
          expect(screen.queryAllByText('Stretch')).toHaveLength(
            isShown ? 1 : 0,
          );
        },
        { timeout: 5000 },
      );
      const error = screen.queryByText(/^Could not load your habits\. /);
      if (isShown) expect(error).toBeNull();
      else expect(error).toBeOnTheScreen();
      await openPage('Habits');
      if (isShown) {
        // An old total could replace a newer one.
        expect(
          await screen.findByRole('button', { name: 'Add one: Stretch' }),
        ).toBeDisabled();
        expect(
          await screen.findByRole('button', {
            name: todayIs('Stretch', 'nothing'),
          }),
        ).toBeDisabled();
      } else {
        expect(
          await screen.findByText(
            'Could not load your habits',
            {},
            { timeout: 5000 },
          ),
        ).toBeOnTheScreen();
        expect(screen.queryByText('Stretch')).toBeNull();
      }
    },
  );

  it('says when an earlier week cannot be loaded, and can go back', async () => {
    serveHabits(savedHabit());
    await openApp();
    await openPage('Habits');
    await screen.findByRole('button', { name: todayIs('Stretch', 'nothing') });
    offline();
    await press('Previous week');
    expect(
      await screen.findByText(
        /^Could not load this week/,
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();
    await press('Next week');
    expect(
      await screen.findByRole('button', {
        name: todayIs('Stretch', 'nothing'),
      }),
    ).toBeOnTheScreen();
  });
});

describe('recurring tasks', () => {
  const inDays = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return fromDate(date);
  };
  const schedule = {
    repeatFrom: 'schedule',
    every: 1,
    unit: 'month',
    startsOn: '2026-01-27',
  } as const;
  const upcoming = {
    taskId: 'a1',
    dueDate: '2999-02-27',
    scheduledOn: '2999-02-27',
    action: 'scheduled',
    isCloseToLast: false,
    nextIfSkipped: '2999-03-27',
  } as const;
  const plants: RecurringTask = {
    id: 'c1',
    title: 'Water the plants',
    description: null,
    priority: null,
    projectId: null,
    areaId: null,
    schedule,
    upcoming,
    resumesOn: null,
    lastDoneOn: '2026-01-27',
    pausedAt: null,
    archivedAt: null,
    createdAt: time,
    updatedAt: time,
  };
  const bins: RecurringTask = {
    ...plants,
    id: 'c2',
    title: 'Clean the bins',
    upcoming: null,
    lastDoneOn: null,
    archivedAt: '2026-03-01T12:00:00.000Z',
  };
  const recurrence: NonNullable<Task['recurrence']> = {
    recurringTaskId: 'c1',
    occurrence: 2,
    scheduledOn: '2999-02-27',
    schedule,
    lastDoneOn: '2026-01-27',
    isCloseToLast: false,
  };
  const water: Task = {
    ...task,
    title: 'Water the plants',
    action: 'scheduled',
    status: 'not_started',
    dueDate: '2999-02-27',
    recurrence,
  };

  /** What was sent to change anything. */
  let sent: { path: string; body: unknown }[];
  /** What the next dates would be. */
  let dates: string[];

  /** Answers like the API, keeping changes to these items. */
  function serveRecurring(recurring: RecurringTask[], tasks: Task[] = []) {
    mockApi.mockImplementation(async (request) => {
      const { pathname, searchParams } = new URL(request.url);
      const [, collection, id, step] = pathname.split('/');
      const text = request.method === 'GET' ? '' : await request.text();
      const body = (text ? JSON.parse(text) : {}) as Partial<RecurringTask> & {
        dueDate?: string;
        finishedOn?: string;
      };
      if (request.method !== 'GET') sent.push({ path: pathname, body });
      const view = searchParams.get('view');
      const isIn = (item: { archivedAt: string | null }) =>
        !view || (view === 'archived') === (item.archivedAt !== null);
      if (collection === 'tasks') {
        const found = tasks.find((item) => item.id === id);
        if (id && !found) return reply(404, { message: 'Task not found' });
        if (found) {
          Object.assign(found, body);
          if (step === 'archive') {
            Object.assign(found, { status: 'not_doing', archivedAt: time });
          }
          const isDone = ['done', 'not_doing'].includes(found.status);
          found.completedAt = isDone ? time : null;
          found.finishedOn = isDone ? (body.finishedOn ?? today()) : null;
          return reply(200, found);
        }
        const isHistory = searchParams.has('recurringTaskId');
        return replyPage(
          tasks.filter(
            (item) =>
              isHistory === (item.completedAt !== null) &&
              (isHistory || view === item.action),
          ),
          searchParams,
        );
      }
      if (collection !== 'recurring-tasks') {
        return reply(200, { items: [], total: 0 });
      }
      if (id === 'dates') return reply(200, { dates });
      if (!id && request.method === 'POST') {
        const created = { ...plants, ...body, id: 'c9' };
        recurring.push(created);
        return reply(201, created);
      }
      const found = recurring.find((item) => item.id === id);
      if (!found) return replyPage(recurring.filter(isIn), searchParams);
      if (step === 'pause') {
        Object.assign(found, {
          pausedAt: time,
          upcoming: null,
          resumesOn: '2999-04-27',
        });
        tasks.length = 0;
      } else if (step === 'resume' || step === 'restore') {
        Object.assign(found, {
          pausedAt: null,
          archivedAt: null,
          upcoming: { ...upcoming, dueDate: body.dueDate ?? upcoming.dueDate },
        });
      } else if (step === 'archive') found.archivedAt = time;
      else if (request.method === 'PATCH') {
        Object.assign(found, {
          ...body,
          schedule: { ...found.schedule, ...body.schedule },
        });
      }
      return reply(200, found);
    });
  }

  const openRecurring = async (name: RegExp) => {
    await openApp();
    await openView('Recurring');
    await fireEvent.press(await screen.findByRole('button', { name }));
  };
  const choose = async (name: string) =>
    fireEvent.press(await screen.findByRole('radio', { name }));

  beforeEach(() => {
    startSession('session');
    sent = [];
    dates = ['2999-05-01', '2999-06-01'];
  });

  it('describes them in words, with stopped ones below', async () => {
    serveRecurring([
      { ...plants },
      {
        ...plants,
        id: 'c3',
        title: 'Test the alarm',
        upcoming: { ...upcoming, dueDate: inDays(-1), action: 'waiting' },
        lastDoneOn: null,
      },
      { ...plants, id: 'c4', title: 'Mow', upcoming: null, pausedAt: time },
      { ...bins },
    ]);
    await openApp();
    await openView('Recurring');
    expect(
      await screen.findByRole('button', {
        name: 'Water the plants, Every month on the 27th, next due 27 Feb 2999, Scheduled, Last done 27 Jan 2026',
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: /^Test the alarm, .*, overdue, Waiting$/,
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /^Mow, .*, paused, / }),
    ).toBeOnTheScreen();
    expect(screen.getByText('3 recurring tasks')).toBeOnTheScreen();
    expect(
      await screen.findByRole('heading', { name: 'Stopped' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Clean the bins, Every month on the 27th, stopped 1 Mar 2026',
      }),
    ).toBeOnTheScreen();
  });

  it('creates one, after asking for its first date', async () => {
    const recurring: RecurringTask[] = [];
    serveRecurring(recurring);
    await openApp();
    await openView('Recurring');
    expect(await screen.findByText(/^Nothing is repeating/)).toBeOnTheScreen();
    expect(screen.queryByRole('heading', { name: 'Stopped' })).toBeNull();
    await press('New task');
    await fireEvent.changeText(
      await screen.findByLabelText('Title'),
      'Descale the kettle',
    );
    // It always starts in Scheduled.
    expect(screen.queryByLabelText(/^Action:/)).toBeNull();
    expect(screen.queryByLabelText(/^Due date:/)).toBeNull();
    await press('Repeat: Every week');
    await choose('Custom…');
    await fireEvent.changeText(await screen.findByLabelText('Every'), '0');
    expect(screen.getByText('Enter a number from 1 to 365')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Every'), '3');
    await press('Create');
    expect(
      await screen.findByText('A repeating task needs a first due date'),
    ).toBeOnTheScreen();
    await press('First due date: none');
    await press('Today');
    expect(
      await screen.findByText(/^Every 3 weeks on .* Next: 1 May 2999, /),
    ).toBeOnTheScreen();
    await press('Create');
    expect(
      await screen.findByRole('button', { name: /^Descale the kettle/ }),
    ).toBeOnTheScreen();
    expect(sent).toEqual([
      {
        path: '/recurring-tasks',
        body: {
          id: 'image-1',
          title: 'Descale the kettle',
          description: null,
          priority: null,
          projectId: null,
          areaId: null,
          schedule: {
            repeatFrom: 'schedule',
            every: 3,
            unit: 'week',
            startsOn: today(),
          },
        },
      },
    ]);
  });

  it('makes an existing task repeat, starting from its due date', async () => {
    const plain = { ...water, recurrence: null, action: 'next' } as Task;
    serveRecurring([], [plain]);
    await openApp();
    await fireEvent.press(await screen.findByLabelText(/^Water the plants,/));
    await press('Repeats: Doesn’t repeat');
    await press('Repeat: Every week');
    await choose('Every month');
    await press('Repeat');
    await waitFor(() =>
      expect(sent).toMatchObject([
        {
          path: '/recurring-tasks',
          body: {
            taskId: 'a1',
            schedule: { unit: 'month', every: 1, startsOn: '2999-02-27' },
          },
        },
      ]),
    );
    expect(
      await screen.findByLabelText('Repeats: Doesn’t repeat'),
    ).toBeOnTheScreen();
  });

  it('marks its tasks, which lead to it, and shows its history', async () => {
    serveRecurring(
      [{ ...plants }],
      [
        { ...water },
        {
          ...water,
          id: 'a2',
          status: 'done',
          completedAt: time,
          finishedOn: '2026-01-28',
          recurrence: { ...recurrence, scheduledOn: '2026-01-27' },
        },
      ],
    );
    await openApp();
    await openView('Scheduled');
    expect(await screen.findByTestId('repeat-icon')).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByLabelText(/^Water the plants, .*, repeats$/),
    );
    await press('Repeats: Every month on the 27th');
    expect(
      await screen.findByRole('button', {
        name: 'Done, 28 Jan 2026, Due 27 Jan 2026',
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: /^Open the upcoming task, due 27 Feb 2999/,
      }),
    ).toBeOnTheScreen();
  });

  it('changes the settings with a button, after showing the new dates', async () => {
    serveRecurring([{ ...plants }]);
    await openRecurring(/^Water the plants/);
    await press('Edit');
    await fireEvent.changeText(
      await screen.findByLabelText('Title'),
      'Feed the plants',
    );
    await press('Repeat: Every month');
    await choose('Every year');
    expect(
      await screen.findByText(/^Every year on 27 January\. Next: 1 May 2999/),
    ).toBeOnTheScreen();
    await press('Save');
    expect(
      await screen.findByRole('heading', { name: 'Feed the plants' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Every year on 27 January')).toBeOnTheScreen();
    expect(sent).toEqual([
      {
        path: '/recurring-tasks/c1',
        body: { title: 'Feed the plants', schedule: { unit: 'year' } },
      },
    ]);
  });

  it('keeps what was typed when saving fails, and asks before discarding it', async () => {
    serveRecurring([{ ...plants }]);
    await openRecurring(/^Water the plants/);
    await press('Edit');
    await fireEvent.changeText(await screen.findByLabelText('Title'), 'Feed');
    mockApi.mockResolvedValueOnce(reply(500, {}));
    await press('Save');
    expect(
      await screen.findByText("Couldn't update recurring task"),
    ).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Feed')).toBeOnTheScreen();
    await act(() => router.back());
    expect(await screen.findByText('Discard your changes?')).toBeOnTheScreen();
  });

  it('pauses, and resumes on the date that was suggested', async () => {
    serveRecurring([{ ...plants }]);
    await openRecurring(/^Water the plants/);
    await press('More');
    await press('Pause');
    expect(
      await screen.findByText('It is hidden while this is paused.'),
    ).toBeOnTheScreen();
    await press('Resume');
    await press('Use 27 Apr 2999');
    expect(
      await screen.findByRole('button', { name: /due 27 Apr 2999/ }),
    ).toBeOnTheScreen();
    expect(sent.at(-1)).toEqual({
      path: '/recurring-tasks/c1/resume',
      body: { dueDate: '2999-04-27' },
    });
  });

  it('stops without asking, and can be restored', async () => {
    serveRecurring([{ ...plants }]);
    await openRecurring(/^Water the plants/);
    await press('More');
    await press('Stop repeating');
    expect(await screen.findByText(/^This is the last one/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeOnTheScreen();
    // Its task is still open, so there is no date to ask for.
    await press('Restore');
    expect(
      await screen.findByRole('button', { name: 'More' }),
    ).toBeOnTheScreen();
    expect(sent.map(({ path }) => path)).toEqual([
      '/recurring-tasks/c1/archive',
      '/recurring-tasks/c1/restore',
    ]);
  });

  it('leads from a task that has been hidden to its recurring task', async () => {
    serveRecurring([{ ...plants }], [{ ...water }]);
    await openRecurring(/^Water the plants/);
    await press(
      (await screen.findByRole('button', { name: /^Open the upcoming/ })).props
        .accessibilityLabel as string,
    );
    await press('Repeats: Every month on the 27th');
    await press('More');
    await press('Pause');
    await screen.findByText('It is hidden while this is paused.');
    await act(() => router.back());
    expect(
      await screen.findByText(/^This task is hidden for now/),
    ).toBeOnTheScreen();
    await press('Open the recurring task');
    expect(
      await screen.findByRole('button', { name: 'Resume' }),
    ).toBeOnTheScreen();
  });

  const next = { ...upcoming, taskId: 'a5', dueDate: '2999-03-27' };
  const finished: Task = {
    ...water,
    status: 'done',
    completedAt: time,
    finishedOn: '2026-01-25',
  };
  const openTask = async (view: string) => {
    await openApp();
    await openView(view);
    await fireEvent.press(await screen.findByLabelText(/^Water the plants,/));
  };

  it('says what is next after finishing one, and Undo reopens it', async () => {
    serveRecurring([{ ...plants, upcoming: next }], [{ ...water }]);
    await openApp();
    await openView('Scheduled');
    await fireEvent.press(await circle('Water the plants'));
    expect(await screen.findByText(/^Next: 27 Mar 2999, /)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Skip to/ })).toBeNull();
    await press('Undo');
    await waitFor(() =>
      expect(sent.map(({ body }) => body)).toEqual([
        { status: 'done' },
        { status: 'not_started' },
      ]),
    );
  });

  it('offers to skip the next one if it is soon after', async () => {
    serveRecurring(
      [{ ...plants, upcoming: { ...next, isCloseToLast: true } }],
      [{ ...water }],
    );
    await openApp();
    await openView('Scheduled');
    await fireEvent.press(await circle('Water the plants'));
    await press('Skip to 27 Mar 2999');
    await waitFor(() =>
      expect(sent.at(-1)).toEqual({
        path: '/tasks/a5',
        body: { status: 'not_doing' },
      }),
    );
  });

  it('keeps Undo when what is next cannot be loaded', async () => {
    serveRecurring([], [{ ...water }]);
    const answer = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) =>
      request.url.endsWith('/recurring-tasks/c1')
        ? reply(500, {})
        : ((await answer?.(request)) ?? reply(404)),
    );
    await openApp();
    await openView('Scheduled');
    await fireEvent.press(await circle('Water the plants'));
    expect(
      await screen.findByRole('button', { name: 'Undo' }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('returns the day it was done when Undo finishes it again', async () => {
    serveRecurring([{ ...plants }], [{ ...finished, projectId: null }]);
    const answer = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) =>
      new URL(request.url).searchParams.get('view') === 'completed'
        ? replyPage([finished], new URLSearchParams())
        : ((await answer?.(request)) ?? reply(404)),
    );
    await openApp();
    await openView('Completed');
    await fireEvent.press(await circle('Water the plants'));
    await press('Undo');
    await waitFor(() =>
      expect(sent.map(({ body }) => body)).toEqual([
        { status: 'not_started' },
        { status: 'done', finishedOn: '2026-01-25' },
      ]),
    );
  });

  it('corrects the day it was done', async () => {
    serveRecurring([{ ...plants }], [{ ...finished }]);
    await openRecurring(/^Water the plants/);
    await press('Done, 25 Jan 2026, Due 27 Feb 2999');
    await press('Done on: 25 Jan 2026');
    // It always has one, so it cannot be cleared.
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
    await press('24 Jan 2026');
    expect(
      await screen.findByRole('button', { name: 'Done on: 24 Jan 2026' }),
    ).toBeOnTheScreen();
    expect(sent).toEqual([
      { path: '/tasks/a1', body: { finishedOn: '2026-01-24' } },
    ]);
  });

  it('warns that one is soon after the last, and skips it', async () => {
    serveRecurring(
      [{ ...plants, upcoming: next }],
      [{ ...water, recurrence: { ...recurrence, isCloseToLast: true } }],
    );
    await openTask('Scheduled');
    expect(
      await screen.findByText(/^This is due soon after the last one/),
    ).toBeOnTheScreen();
    await press('Skip');
    expect(
      await screen.findByRole('button', { name: /^Skipped on:/ }),
    ).toBeOnTheScreen();
    expect(sent).toEqual([
      { path: '/tasks/a1', body: { status: 'not_doing' } },
    ]);
  });

  it.each([
    { choice: 'Skip', path: '/tasks/a1/archive', body: {} },
    {
      choice: 'Stop repeating',
      path: '/recurring-tasks/c1/archive',
      body: { archiveCurrent: true },
    },
  ])('asks before archiving one: $choice', async ({ choice, path, body }) => {
    serveRecurring([{ ...plants }], [{ ...water }]);
    await openTask('Scheduled');
    await press('Archive');
    expect(sent).toEqual([]);
    // The page behind the sheet has Skip too.
    await screen.findByRole('button', { name: 'Stop repeating' });
    const [button] = screen.getAllByRole('button', { name: choice }).reverse();
    if (button) await fireEvent.press(button);
    await waitFor(() => expect(sent).toEqual([{ path, body }]));
  });

  it('returns the task that was archived when Undo restores it', async () => {
    const open: Task = { ...water, status: 'in_progress' };
    serveRecurring([{ ...plants }], [open]);
    await openTask('Scheduled');
    await press('Archive');
    await press('Stop repeating');
    await press('Undo');
    // In this order, or restoring would create another task.
    await waitFor(() =>
      expect(sent.slice(1)).toEqual([
        { path: '/tasks/a1', body: { status: 'in_progress' } },
        { path: '/recurring-tasks/c1/restore', body: {} },
      ]),
    );
  });

  it('does not ask when it has already stopped', async () => {
    serveRecurring([{ ...plants, archivedAt: time }], [{ ...water }]);
    await openTask('Scheduled');
    await press('Archive');
    expect(
      await screen.findByText(/^The recurring task has already stopped/),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Stop repeating' })).toBeNull();
  });

  it('says if any still add tasks to a project that was archived', async () => {
    serve({ projects: [{ ...house }], areas: [home] });
    const answer = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) =>
      new URL(request.url).pathname === '/recurring-tasks'
        ? replyPage(
            [
              { ...plants, projectId: 'p1' },
              { ...plants, id: 'c5', projectId: 'p1', pausedAt: time },
              { ...plants, id: 'c6' },
            ],
            new URLSearchParams(),
          )
        : ((await answer?.(request)) ?? reply(404)),
    );
    await openApp();
    await openPage('Projects');
    await press('House, Not started, area Home');
    await press('Archive');
    expect(
      await screen.findByText('1 recurring task still adds tasks to it.'),
    ).toBeOnTheScreen();
  });

  it('copes with values added to the API after the app was built', async () => {
    const newer = {
      ...plants,
      schedule: { ...schedule, unit: 'fortnight' },
      upcoming: { ...upcoming, action: 'delegated' },
    } as unknown as RecurringTask;
    serveRecurring([newer]);
    await openRecurring(/^Water the plants/);
    expect(
      await screen.findByRole('button', { name: /^Open the upcoming/ }),
    ).toBeOnTheScreen();
  });

  it('shows them without a connection, but does not edit them', async () => {
    serveRecurring([{ ...plants }, { ...bins }]);
    const app = await openApp();
    await waitFor(() => expect(mockSaved).toContain('Clean the bins'), {
      timeout: 5000,
    });
    await app.unmount();
    mockSaved = (mockSaved ?? '').replace(
      /"dataUpdatedAt":(\d+)/g,
      (_, updated) => `"dataUpdatedAt":${Number(updated) - 3_600_000}`,
    );
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
    await openApp();
    await openView('Recurring');
    expect(await screen.findByLabelText(/^Clean the bins/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(/^Water the plants/));
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeDisabled();
  });
});

describe('search', () => {
  const found: SearchResult = {
    type: 'note',
    id: 'n1',
    title: 'Paint colours',
    author: null,
    project: 'House',
    areas: ['Home'],
    outcome: null,
    birthday: null,
    archivedAt: null,
    excerpt: 'Blue walls',
    attachmentNames: [],
  };
  /** What each search asked for. */
  const searches: object[] = [];

  /** Answers searches with these results, and anything else like the API. */
  function serveResults(items: object[], isFuzzy = false) {
    serve({ areas: [home], projects: [house], notes: [{ ...paint }] });
    const others = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) => {
      if (new URL(request.url).pathname !== '/search') {
        return others?.(request) ?? reply(500);
      }
      const body = (await request.json()) as { limit: number; offset: number };
      searches.push(body);
      const page = items.slice(body.offset, body.offset + body.limit);
      return reply(200, { items: page, total: items.length, isFuzzy });
    });
  }

  async function searchFor(text: string) {
    const input = screen.getByLabelText('Search', { exact: true });
    await fireEvent.changeText(input, text);
    await fireEvent(input, 'submitEditing');
  }

  async function openSearch() {
    await openApp();
    await press('Search');
    await screen.findByText(/^Find any task/);
  }

  beforeEach(() => {
    searches.length = 0;
    startSession('session');
  });

  it('describes results in words, opens one, and refreshes after a change', async () => {
    serveResults([
      found,
      {
        ...found,
        type: 'task',
        id: 'a1',
        title: 'Buy paint',
        areas: [],
        outcome: 'done',
        archivedAt: time,
        excerpt: null,
        attachmentNames: ['Paint.pdf'],
      },
    ]);
    await openSearch();
    await searchFor('  ');
    expect(searches).toEqual([]);
    await searchFor(' paint ');
    expect(await screen.findByText('2 results')).toBeOnTheScreen();
    expect(searches).toEqual([
      { text: 'paint', isRefresh: false, limit: 25, offset: 0 },
    ]);
    expect(
      screen.getByLabelText(
        'Task, Buy paint, Done, Archived, project House, attachment Paint.pdf',
      ),
    ).toBeOnTheScreen();
    await press('Note, Paint colours, project House, area Home, Blue walls');
    const title = await screen.findByLabelText('Title');
    await waitFor(() => expect(title.props.editable).toBe(true));
    const before = searches.length;
    await fireEvent.changeText(title, 'Wall colours');
    await fireEvent(title, 'blur');
    await waitFor(() => expect(searches.length).toBeGreaterThan(before));
    expect(searches.at(-1)).toMatchObject({ text: 'paint', isRefresh: true });
  });

  it('opens a birthday that is archived', async () => {
    const { id, name, day, month } = ada;
    serveResults([
      {
        ...found,
        type: 'birthday',
        id,
        title: name,
        project: null,
        areas: [],
        birthday: { day, month, year: null },
        archivedAt: time,
        excerpt: null,
      },
    ]);
    const others = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) =>
      new URL(request.url).pathname === '/birthdays'
        ? reply(200, { items: [{ ...ada, archivedAt: time }], total: 1 })
        : (others?.(request) ?? reply(500)),
    );
    await openSearch();
    await searchFor('ada');
    await press('Birthday, Ada, 3 Jul, Archived');
    expect(await screen.findByDisplayValue('1990')).toBeOnTheScreen();
  });

  it('loads more results, and says when they are only similar', async () => {
    serveResults(
      Array.from({ length: 30 }, (_, index) => ({
        ...found,
        id: `n${index}`,
        title: `Paint ${index}`,
      })),
      true,
    );
    await openSearch();
    await searchFor('piant');
    expect(
      await screen.findByText('No exact matches. Showing similar results.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('30 results')).toBeOnTheScreen();
    await press('Load More');
    await waitFor(() =>
      expect(searches.at(-1)).toMatchObject({ text: 'piant', offset: 25 }),
    );
  });

  it('says when nothing matches', async () => {
    serveResults([]);
    await openSearch();
    await searchFor('xylophone');
    expect(
      await screen.findByText('Nothing matches “xylophone”.'),
    ).toBeOnTheScreen();
  });

  it('copes with a type and outcome added after the app was built', async () => {
    serveResults([{ ...found, type: 'recipe', outcome: 'cooked' }]);
    await openSearch();
    await searchFor('paint');
    expect(
      await screen.findByLabelText(
        'Paint colours, project House, area Home, Blue walls',
      ),
    ).toBeDisabled();
  });

  it('says when there is no connection, and can try again', async () => {
    serveResults([found]);
    await openSearch();
    const answer = mockApi.getMockImplementation();
    mockApi.mockRejectedValue(new TypeError('Network request failed'));
    await searchFor('paint');
    expect(
      await screen.findByText(/Can't reach the server/, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    mockApi.mockImplementation(answer);
    await press('Try again');
    expect(await screen.findByText('1 result')).toBeOnTheScreen();
  });
});

describe('changing properties in a list', () => {
  const garden: Area = { ...home, id: 'r2', name: 'Garden' };

  beforeEach(() => startSession('session'));

  const choose = async (property: string, option: string) => {
    await press(property);
    await fireEvent.press(await screen.findByRole('radio', { name: option }));
  };

  it('moves a task to another list, and Undo returns it', async () => {
    const saved = { ...task };
    serveTasks(saved);
    await openApp();
    await choose('Action of Buy milk: Next', 'Waiting');
    expect(await screen.findByText('Nothing to do next.')).toBeOnTheScreen();
    expect(saved.action).toBe('waiting');

    await press('Undo');
    expect(
      await screen.findByLabelText('Buy milk, Next, In progress'),
    ).toBeOnTheScreen();
    expect(saved.action).toBe('next');
  });

  it('asks for a due date to schedule a task, and Undo returns both', async () => {
    const saved = { ...task };
    serveTasks(saved);
    await openApp();
    const changes = () =>
      mockApi.mock.calls.filter(([{ method }]) => method === 'PATCH').length;
    await choose('Action of Buy milk: Next', 'Scheduled');
    expect(
      await screen.findByText('A scheduled task needs a due date'),
    ).toBeOnTheScreen();
    await press('Cancel');
    await waitFor(() =>
      expect(
        screen.queryByText('A scheduled task needs a due date'),
      ).toBeNull(),
    );
    expect(screen.getByLabelText('Action of Buy milk: Next')).toBeOnTheScreen();
    expect(changes()).toBe(0);

    await choose('Action of Buy milk: Next', 'Scheduled');
    await press('Today');
    expect(await screen.findByText('Nothing to do next.')).toBeOnTheScreen();
    expect(saved).toMatchObject({ action: 'scheduled', dueDate: today() });
    // Saving one before the other would be refused.
    expect(changes()).toBe(1);

    await press('Undo');
    expect(
      await screen.findByLabelText('Buy milk, Next, In progress'),
    ).toBeOnTheScreen();
    expect(saved).toMatchObject({ action: 'next', dueDate: null });
  });

  it('schedules a task that has a due date without asking', async () => {
    const saved = { ...task, dueDate: '2999-07-03' };
    serveTasks(saved);
    await openApp();
    await choose('Action of Buy milk: Next', 'Scheduled');
    expect(await screen.findByText('Nothing to do next.')).toBeOnTheScreen();
    expect(saved).toMatchObject({ action: 'scheduled', dueDate: '2999-07-03' });
  });

  it('returns a property if saving fails', async () => {
    serveTasks({ ...task, priority: 'low' });
    await openApp();
    await press('Priority of Buy milk: Low');
    const high = await screen.findByRole('radio', { name: 'High' });
    mockApi.mockResolvedValueOnce(reply(500));
    await fireEvent.press(high);
    expect(
      await screen.findByText("Couldn't update task priority"),
    ).toBeOnTheScreen();
    expect(
      await screen.findByLabelText('Priority of Buy milk: Low'),
    ).toBeOnTheScreen();
  });

  it('clears a due date, and Undo returns it', async () => {
    const saved = { ...task, dueDate: '2999-07-03' };
    serveTasks(saved);
    await openApp();
    await press('Due date of Buy milk: 3 Jul 2999');
    await press('Clear');
    await waitFor(() => expect(saved.dueDate).toBeNull());
    await waitFor(() =>
      expect(screen.queryByLabelText(/^Due date of/)).toBeNull(),
    );

    await press('Undo');
    expect(
      await screen.findByLabelText('Due date of Buy milk: 3 Jul 2999'),
    ).toBeOnTheScreen();
  });

  it('changes the area of a project', async () => {
    const saved = { ...house };
    serve({ projects: [saved], areas: [home, garden] });
    await openApp();
    await openPage('Projects');
    await choose('Area of House: Home', 'Garden');
    expect(
      await screen.findByLabelText('House, Not started, area Garden'),
    ).toBeOnTheScreen();
    await press('Undo');
    expect(
      await screen.findByLabelText('House, Not started, area Home'),
    ).toBeOnTheScreen();
    expect(saved.areaId).toBe('r1');
  });

  it('returns the dates of a book that the API changed with its status', async () => {
    const saved: Book = {
      ...dune,
      status: 'read',
      startDate: '2026-07-01',
      finishDate: '2026-07-03',
    };
    serve({ books: [saved] });
    await openApp();
    await openPage('Books');
    await openView('Read');
    await chooseLayout('List');
    await choose('Status of Dune: Read', 'Reading');
    await waitFor(() => expect(saved.status).toBe('reading'));
    // As the API does for a book that has not been read.
    saved.finishDate = null;

    await press('Undo');
    expect(
      await screen.findByLabelText('Dune, Read, Finished 3 Jul 2026'),
    ).toBeOnTheScreen();
    expect(saved).toMatchObject({
      status: 'read',
      startDate: '2026-07-01',
      finishDate: '2026-07-03',
    });
  });

  it('changes the rating and shown date of a book', async () => {
    const saved: Book = {
      ...dune,
      status: 'want_to_read',
      rating: 4,
      startDate: '2026-07-01',
    };
    serve({ books: [saved] });
    await openApp();
    await openPage('Books');
    await openView('Want to read');
    await choose('Rating of Dune: 4 stars', '5 stars');
    await waitFor(() => expect(saved.rating).toBe(5));
    await press('Started of Dune: 1 Jul 2026');
    await press('2 Jul 2026');
    await waitFor(() => expect(saved.startDate).toBe('2026-07-02'));
  });

  it('moves a note, but not the area that its project decides', async () => {
    const filed = { ...paint, projectId: 'p1', areaId: 'r1' };
    const loose = { ...paint, id: 'n2', title: 'Seeds', areaId: 'r1' };
    serve({ projects: [house], areas: [home, garden], notes: [filed, loose] });
    await openApp();
    await openPage('Notes');
    await choose('Area of Seeds: Home', 'Garden');
    await waitFor(() => expect(loose.areaId).toBe('r2'));
    expect(screen.queryByLabelText(/^Area of Paint colours/)).toBeNull();

    await choose('Project of Paint colours: House', 'None');
    await waitFor(() => expect(filed.projectId).toBeNull());
  });
});

describe('images', () => {
  const saved = (id: string) => ({ id, width: 40, height: 30 });
  const choose = (...uris: string[]) =>
    jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({
      canceled: false,
      assets: uris.map((uri) => ({
        uri,
        mimeType: 'image/heic',
        width: 40,
        height: 30,
      })),
    });
  /** Every source that was given to a picture on the screen. */
  const shown = (label: string) =>
    screen
      .getByLabelText(label)
      .queryAll((element) => 'cachePolicy' in element.props)
      .map(({ props }) => props as Record<string, unknown>);

  let note: Note;
  /** Answers to uploads, before they start to work. */
  let uploadErrors: Response[];
  let uploaded: string[];
  beforeEach(() => {
    startSession('token');
    note = { ...paint, images: [] };
    uploadErrors = [];
    uploaded = [];
    serve({ notes: [note] });
    const answer = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) => {
      const { pathname } = new URL(request.url);
      if (!pathname.startsWith('/images')) return answer!(request);
      const id = pathname.split('/')[2]!;
      if (request.method === 'PUT') {
        uploaded.push(id);
        const error = uploadErrors.shift();
        if (error) return error;
        note.images = [...note.images, saved(id)];
        return reply(200, saved(id));
      }
      if (request.method === 'DELETE') {
        note.images = note.images.filter((image) => image.id !== id);
        return new Response(null, { status: 204 });
      }
      return reply(200, {
        items: note.images.map((image) => ({
          id: image.id,
          url: `https://storage.test/${image.id}/image`,
          thumbnailUrl: `https://storage.test/${image.id}/thumbnail`,
        })),
      });
    });
    // Uploads have their own time limit, so they do not use the client's.
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation((request) => mockApi(request as Request));
    jest.mocked(ImageManipulator.manipulate).mockImplementation(
      (uri) =>
        ({
          renderAsync: async () => ({
            saveAsync: async () => ({ uri: `${String(uri)}.small` }),
            release: jest.fn(),
          }),
          release: jest.fn(),
        }) as never,
    );
  });

  const openNote = async () => {
    await openApp();
    await openPage('Notes');
    await fireEvent.press(await screen.findByLabelText(/^Paint colours/));
    await screen.findByDisplayValue('Paint colours');
  };
  const addPhotos = async () => {
    await press('Add images');
    await press('Choose photos');
  };

  it('adds photos in order, smaller, and removes the copies', async () => {
    await openNote();
    choose('a.heic', 'b.heic');
    await addPhotos();
    expect(
      await screen.findByRole('button', { name: 'Open image 2 of 2' }),
    ).toBeOnTheScreen();
    expect(uploaded).toEqual(['image-1', 'image-2']);
    expect(ImageManipulator.manipulate).toHaveBeenCalledWith('a.heic', {
      maxWidth: 2560,
      maxHeight: 2560,
    });
    await waitFor(() =>
      expect(mockDeleted).toEqual(
        expect.arrayContaining([
          'a.heic',
          'a.heic.small',
          'b.heic',
          'b.heic.small',
        ]),
      ),
    );
  });

  it('tries again with the same ID, and keeps the photo until then', async () => {
    await openNote();
    uploadErrors = [reply(500)];
    choose('a.heic');
    await addPhotos();
    expect(await screen.findByText(/^Couldn't add image/)).toBeOnTheScreen();
    expect(mockDeleted).not.toContain('a.heic');
    await press('Retry adding image');
    expect(
      await screen.findByRole('button', { name: 'Open image 1 of 1' }),
    ).toBeOnTheScreen();
    expect(uploaded).toEqual(['image-1', 'image-1']);
    await waitFor(() => expect(mockDeleted).toContain('a.heic'));
  });

  it('deletes a photo that could not be added when leaving', async () => {
    await openNote();
    uploadErrors = [reply(500)];
    choose('a.heic');
    await addPhotos();
    await screen.findByText(/^Couldn't add image/);
    await act(() => router.back());
    await waitFor(() => expect(mockDeleted).toContain('a.heic'));
  });

  it('does not offer to retry a file that is not an image', async () => {
    await openNote();
    jest.mocked(ImageManipulator.manipulate).mockImplementation(() => {
      throw new Error('Could not load /secret/name.heic');
    });
    choose('a.heic');
    await addPhotos();
    expect(
      await screen.findByText(/This image could not be opened/),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Retry')).toBeNull();
    expect(uploaded).toEqual([]);
    expect(captureException).not.toHaveBeenCalled();
    await press('Dismiss failed image');
    expect(mockDeleted).toContain('a.heic');
  });

  it('explains how to allow the camera', async () => {
    await openNote();
    jest
      .mocked(requestCameraPermissionsAsync)
      .mockResolvedValueOnce({ granted: false } as never);
    await press('Add images');
    await press('Take a photo');
    expect(
      await screen.findByText(/^Allow this app to use the camera/),
    ).toBeOnTheScreen();
    expect(launchCameraAsync).not.toHaveBeenCalled();
  });

  it('saves only thumbnails on the phone, and deletes after asking', async () => {
    note.images = [saved('i1')];
    await openNote();
    await waitFor(() =>
      expect(shown('Open image 1 of 1')).toEqual([
        expect.objectContaining({
          cachePolicy: 'disk',
          source: {
            uri: 'https://storage.test/i1/thumbnail',
            cacheKey: 'thumbnail-i1',
          },
        }),
      ]),
    );
    await press('Open image 1 of 1');
    expect(shown('image 1 of 1')).toContainEqual(
      expect.objectContaining({
        cachePolicy: 'memory',
        source: { uri: 'https://storage.test/i1/image' },
      }),
    );

    await press('Delete');
    expect(await screen.findByText('Delete this image?')).toBeOnTheScreen();
    await press('Cancel');
    expect(note.images).toHaveLength(1);
    await press('Delete');
    await press('Delete image');
    await waitFor(() =>
      expect(screen.queryByLabelText('image 1 of 1')).toBeNull(),
    );
    expect(note.images).toEqual([]);
  });

  it('grows an image from its thumbnail, and closes it', async () => {
    note.images = [saved('i1')];
    await openNote();
    const thumbnail = { x: 16, y: 500, width: 96, height: 96 };
    jest.mocked(placeOf).mockReturnValueOnce(thumbnail);
    await press('Open image 1 of 1');
    await fireEvent(screen.getByTestId('image-box'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 100, width: 400, height: 600 } },
    });
    const growing = screen.getByTestId('growing-image', {
      includeHiddenElements: true,
    });
    expect(growing).toHaveStyle({ left: 16, top: 500, width: 96, height: 96 });

    await press('Close');
    await waitFor(() =>
      expect(screen.queryByLabelText('image 1 of 1')).toBeNull(),
    );
  });

  it('shows a thumbnail even if finding a saved copy fails late', async () => {
    note.images = [saved('i1')];
    const answer = mockApi.getMockImplementation();
    let sendLinks = () => {};
    const wait = new Promise<void>((resolve) => (sendLinks = resolve));
    mockApi.mockImplementation(async (request) => {
      if (request.url.includes('/images/links')) await wait;
      return answer!(request);
    });
    await openNote();
    const picture = () =>
      screen
        .getByLabelText('Open image 1 of 1')
        .queryAll((element) => 'cachePolicy' in element.props)[0]!;
    const looking = picture();
    expect(looking.props.source).toMatchObject({
      uri: 'https://saved.invalid/i1',
    });
    await act(async () => sendLinks());
    const link = { uri: 'https://storage.test/i1/thumbnail' };
    await waitFor(() => expect(picture().props.source).toMatchObject(link));

    // Android reports a failure a moment later, to whatever is then there.
    await fireEvent(looking, 'error');
    expect(picture().props.source).toMatchObject(link);
  });

  it('shows saved thumbnails without a connection, but changes nothing', async () => {
    note.images = [saved('i1')];
    const answer = mockApi.getMockImplementation();
    mockApi.mockImplementation((request) =>
      request.url.includes('/images')
        ? Promise.reject(new TypeError('Network request failed'))
        : answer!(request),
    );
    mockIsConnected = false;
    await openNote();
    const [thumbnail] = shown('Open image 1 of 1');
    expect(thumbnail!.source).toEqual({
      uri: 'https://saved.invalid/i1',
      cacheKey: 'thumbnail-i1',
    });
    expect(
      screen.getByRole('button', { name: 'Connect to add images' }),
    ).toBeDisabled();
    await press('Open image 1 of 1');
    expect(
      await screen.findByText(
        'Connect to see the whole image',
        {},
        { timeout: 5000 },
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
  });

  it('clears saved images when the session ends', async () => {
    await openNote();
    jest.mocked(Picture.clearDiskCache).mockClear();
    mockDeleted.length = 0;
    await act(() => endSession());
    expect(Picture.clearDiskCache).toHaveBeenCalled();
    expect(Picture.clearMemoryCache).toHaveBeenCalled();
    expect(mockDeleted).toEqual([
      'cache/ImagePicker',
      'cache/ImageManipulator',
      'cache/DocumentPicker',
      'cache/Attachments',
    ]);
  });

  it('adds no more than 20', async () => {
    note.images = Array.from({ length: 20 }, (_, index) => saved(`i${index}`));
    await openNote();
    expect(
      await screen.findByRole('button', { name: '20 images is the most' }),
    ).toBeDisabled();
  });
});

describe('books on Open Library', () => {
  const match: BookMatch = {
    key: '/works/OL1W',
    title: 'The Lantern Keepers',
    author: 'Mara Ellwood',
    year: 1987,
    pageCount: 312,
    openLibraryCoverId: 101,
  };
  let books: Book[];
  let matches: BookMatch[];
  let choices: CoverChoices;
  /** Answers to the next changes of a cover, before they start to work. */
  let errors: Response[];
  let requests: { address: string; body: unknown }[];
  beforeEach(() => {
    startSession('token');
    books = [];
    matches = [match];
    choices = { items: [101, 102], current: null };
    errors = [];
    requests = [];
    serve({ books, areas: [home] });
    const answer = mockApi.getMockImplementation()!;
    mockApi.mockImplementation(async (request) => {
      const { pathname } = new URL(request.url);
      const isOwn =
        /^\/book-covers\/|^\/covers\/|\/(cover-choices|find-cover|open-library-cover)$/;
      if (!isOwn.test(pathname)) return answer(request);
      const text = await request.text();
      const body: unknown = text ? JSON.parse(text) : undefined;
      if (pathname === '/covers/links') return reply(200, { items: [] });
      requests.push({ address: `${request.method} ${pathname}`, body });
      if (pathname === '/book-covers/search') {
        return reply(200, { items: matches });
      }
      if (pathname.endsWith('/cover-choices')) return reply(200, choices);
      const error = errors.shift();
      if (error) return error;
      const book = books.find(({ id }) => pathname.includes(id));
      if (request.method === 'DELETE') {
        books.forEach((item) => (item.cover = null));
        return new Response(null, { status: 204 });
      }
      if (book && pathname.endsWith('/open-library-cover')) {
        const { coverId } = body as ChooseCover;
        book.cover = { id: coverId, width: 400, height: 600, position: 50 };
      }
      return reply(200, book);
    });
  });
  const changes = () =>
    requests.filter(({ address }) => /^(PUT|DELETE)|find-cover/.test(address));
  const openBook = async (book: Book) => {
    books.push(book);
    await openApp();
    await openPage('Books');
    await press(RegExp(`^${book.title}`));
    await press('Change cover');
  };

  it('adds a book from a match, and opens it', async () => {
    await openApp();
    await openPage('Books');
    await press('New book');
    await fireEvent.changeText(
      await screen.findByLabelText('Title'),
      'lantern',
    );
    await press('The Lantern Keepers, Mara Ellwood, 1987 · 312 pages');
    expect(await screen.findByLabelText('Author')).toHaveDisplayValue(
      'Mara Ellwood',
    );
    expect(
      requests.filter(({ address }) => address === 'POST /book-covers/search'),
    ).toEqual([
      { address: 'POST /book-covers/search', body: { title: 'lantern' } },
    ]);
    expect(createdBodies[0]).toEqual({
      title: 'The Lantern Keepers',
      author: 'Mara Ellwood',
      status: 'reading',
      areaIds: [],
    });
    await waitFor(() =>
      expect(changes()).toEqual([
        {
          address: 'PUT /books/k9/open-library-cover',
          body: { coverId: expect.any(String), openLibraryCoverId: 101 },
        },
      ]),
    );
    // Not to the matches.
    await act(() => router.back());
    expect(screen).toHavePathname('/books');
  });

  it('looks for the cover of a book that was typed in', async () => {
    matches = [];
    await openApp();
    await openPage('Books');
    await press('New book');
    await fireEvent.changeText(await screen.findByLabelText('Title'), 'Emma');
    expect(await screen.findByText(/^No matches/)).toBeOnTheScreen();
    await press('Fill it in myself');
    errors = [reply(500)];
    await press('Create');
    expect(await screen.findByLabelText('Emma, Reading')).toBeOnTheScreen();
    await waitFor(() =>
      expect(changes()).toEqual([
        { address: 'POST /books/k9/find-cover', body: undefined },
      ]),
    );
    // The API looks again by itself.
    expect(screen.queryByText(/cover/)).toBeNull();
  });

  it('chooses another cover, asking only before losing a photo', async () => {
    const cover: Cover = { id: 'c1', width: 400, height: 600, position: 50 };
    await openBook({ ...dune, author: 'Mara Ellwood', cover });
    await press('Cover 1');
    expect(await screen.findByText('Replace this cover?')).toBeOnTheScreen();
    expect(changes()).toEqual([]);
    await press('Replace cover');
    await waitFor(() => expect(books[0]?.cover?.id).not.toBe('c1'));

    await press('Change cover');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Cover 1' })).toBeSelected(),
    );
    await press('Cover 2');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Cover 2' })).toBeSelected(),
    );
    expect(changes().map(({ body }) => body)).toMatchObject([
      { openLibraryCoverId: 101 },
      { openLibraryCoverId: 102 },
    ]);
    await press('Remove cover');
    await waitFor(() => expect(books[0]?.cover).toBeNull());
    expect(screen.queryByText('Remove this cover?')).toBeNull();
  });

  it('sends the session for previews, which it does not save', async () => {
    await openBook({ ...dune, author: 'Mara Ellwood' });
    const choice = await screen.findByRole('button', { name: 'Cover 1' });
    const [picture] = choice.queryAll((child) => 'cachePolicy' in child.props);
    expect(picture?.props).toMatchObject({
      source: {
        uri: 'http://api.test/book-covers/previews/101',
        headers: { Authorization: 'Bearer token' },
      },
      cachePolicy: 'memory',
    });
  });

  it('fills in who wrote a book, keeping its title', async () => {
    matches = [match, { ...match, key: '/works/OL2W', author: null }];
    await openBook({ ...dune });
    await press('Mara Ellwood, The Lantern Keepers, 1987 · 312 pages');
    await waitFor(() => expect(books[0]?.cover).not.toBeNull());
    expect(books[0]).toMatchObject({ title: 'Dune', author: 'Mara Ellwood' });
    await waitFor(() =>
      expect(screen.getByLabelText('Author')).toHaveDisplayValue(
        'Mara Ellwood',
      ),
    );
    await waitFor(() => expect(screen.queryByText('Done')).toBeNull());
  });

  it('changes the status and rating with buttons', async () => {
    const saved: Book = { ...dune, rating: 2 };
    await openBook(saved);
    await press('Done');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Read' }));
    await waitFor(() => expect(saved.status).toBe('read'));
    await press('4 stars');
    await waitFor(() => expect(saved.rating).toBe(4));
    await press('4 stars');
    await waitFor(() => expect(saved.rating).toBeNull());
  });
});

describe('covers', () => {
  const first: Cover = { id: 'c1', width: 1800, height: 1200, position: 50 };
  const photo = (uri: string) => ({
    canceled: false as const,
    assets: [{ uri, mimeType: 'image/heic', width: 40, height: 30 }],
  });
  const choose = (uri: string) =>
    jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce(photo(uri));
  /** What is given to the picture on the screen. */
  const picture = () =>
    screen
      .getByLabelText('Cover')
      .queryAll((element) => 'cachePolicy' in element.props)[0]!;

  let note: Note;
  /** Answers to changes, before they start to work. */
  let errors: Response[];
  let requests: string[];
  beforeEach(() => {
    startSession('token');
    note = { ...paint };
    errors = [];
    requests = [];
    mockDeleted.length = 0;
    serve({ notes: [note], areas: [home], projects: [house] });
    const answer = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) => {
      const { pathname, search } = new URL(request.url);
      if (!pathname.startsWith('/covers')) return answer!(request);
      requests.push(`${request.method} ${pathname}${search}`);
      const id = pathname.split('/')[2]!;
      if (request.method === 'GET') {
        return reply(200, {
          expiresAt: time,
          url: `https://storage.test/${id}/image`,
          thumbnailUrl: `https://storage.test/${id}/thumbnail`,
        });
      }
      const error = errors.shift();
      if (error) return error;
      if (request.method === 'DELETE') {
        note.cover = null;
        return new Response(null, { status: 204 });
      }
      note.cover =
        request.method === 'PUT'
          ? { ...first, id }
          : { ...first, ...((await request.json()) as { position: number }) };
      return reply(200, note.cover);
    });
    // Uploads have their own time limit, so they do not use the client's.
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation((request) => mockApi(request as Request));
    jest.mocked(ImageManipulator.manipulate).mockImplementation(
      (uri) =>
        ({
          renderAsync: async () => ({
            saveAsync: async () => ({ uri: `${String(uri)}.small` }),
            release: jest.fn(),
          }),
          release: jest.fn(),
        }) as never,
    );
  });

  const openNote = async () => {
    await openApp();
    await openPage('Notes');
    await fireEvent.press(await screen.findByLabelText(/^Paint colours/));
    await screen.findByDisplayValue('Paint colours');
  };
  /** Waits for the sheet to close, because some buttons share its words. */
  const pressInSheet = async (name: string) => {
    await press(name);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Take a photo' })).toBeNull(),
    );
  };
  const drag = (translationY: number) =>
    act(() =>
      fireGestureHandler(getByGestureTestId('move-cover'), [
        { translationY: 0 },
        { translationY: 0 },
        { translationY },
      ]),
    );

  it('adds a photo, smaller, without asking', async () => {
    await openNote();
    choose('a.heic');
    await press('Add cover');
    expect(await screen.findByText('Add a cover')).toBeOnTheScreen();
    expect(screen.queryByText('Reposition')).toBeNull();
    await press('Choose a photo');
    expect(
      await screen.findByRole('button', { name: 'Change cover' }),
    ).toBeOnTheScreen();
    expect(launchImageLibraryAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ selectionLimit: 1 }),
    );
    expect(screen.queryByRole('button', { name: 'Add cover' })).toBeNull();
    const { id } = note.cover!;
    expect(requests[0]).toBe(`PUT /covers/${id}?itemType=note&itemId=n1`);
    await waitFor(() =>
      expect(picture().props).toMatchObject({
        source: {
          uri: `https://storage.test/${id}/thumbnail`,
          cacheKey: `cover-${id}`,
        },
        cachePolicy: 'disk',
        contentPosition: { left: '50%', top: '50%' },
      }),
    );
    expect(mockDeleted).toEqual(
      expect.arrayContaining(['a.heic', 'a.heic.small']),
    );
  });

  it('asks before replacing, once the photo is chosen', async () => {
    note.cover = { ...first };
    await openNote();
    choose('a.heic');
    await press('Change cover');
    await press('Choose a photo');
    expect(await screen.findByText('Replace this cover?')).toBeOnTheScreen();
    await press('Cancel');
    expect(mockDeleted).toContain('a.heic');
    expect(note.cover.id).toBe('c1');

    choose('b.heic');
    await press('Change cover');
    await press('Choose a photo');
    await press('Replace cover');
    await waitFor(() => expect(note.cover?.id).not.toBe('c1'));
    await waitFor(() =>
      expect(picture().props.source).toMatchObject({
        cacheKey: `cover-${note.cover?.id}`,
      }),
    );
  });

  it('tries again with the same ID', async () => {
    await openNote();
    errors = [reply(500)];
    choose('a.heic');
    await press('Add cover');
    await press('Choose a photo');
    expect(await screen.findByText(/^Couldn't add cover/)).toBeOnTheScreen();
    await press('Retry adding cover');
    await screen.findByRole('button', { name: 'Change cover' });
    const [failed, added] = requests.filter((text) => text.startsWith('PUT'));
    expect(added).toBe(failed);
    expect(screen.queryByText(/^Couldn't add cover/)).toBeNull();
  });

  it('asks before removing', async () => {
    note.cover = { ...first };
    await openNote();
    await press('Change cover');
    await pressInSheet('Remove cover');
    expect(await screen.findByText('Remove this cover?')).toBeOnTheScreen();
    expect(note.cover).not.toBeNull();
    await press('Remove cover');
    expect(
      await screen.findByRole('button', { name: 'Add cover' }),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Cover')).toBeNull();
  });

  it('moves by dragging, and saves only a change', async () => {
    note.cover = { ...first };
    await openNote();
    await press('Change cover');
    await pressInSheet('Reposition');
    // Shown 260 high in a space of 180, so 80 is hidden.
    await fireEvent(screen.getByTestId('move-cover-space'), 'layout', {
      nativeEvent: { layout: { width: 390, height: 180 } },
    });
    await drag(20);
    expect(picture().props.contentPosition).toMatchObject({ top: '25%' });
    // Carries on from there.
    await drag(-16);
    expect(picture().props.contentPosition).toMatchObject({ top: '45%' });
    await press('Cancel');
    expect(picture().props.contentPosition).toMatchObject({ top: '50%' });

    await press('Change cover');
    await pressInSheet('Reposition');
    await press('Save');
    expect(requests.some((text) => text.startsWith('PATCH'))).toBe(false);

    await press('Change cover');
    await pressInSheet('Reposition');
    await fireEvent(
      screen.getByLabelText('Position of the cover'),
      'accessibilityAction',
      { nativeEvent: { actionName: 'increment' } },
    );
    await press('Save');
    expect(picture().props.contentPosition).toMatchObject({ top: '55%' });
    await waitFor(() => expect(note.cover?.position).toBe(55));
  });

  it('returns to the saved position when it cannot be changed', async () => {
    note.cover = { ...first };
    await openNote();
    errors = [reply(500)];
    await press('Change cover');
    await pressInSheet('Reposition');
    await fireEvent(
      screen.getByLabelText('Position of the cover'),
      'accessibilityAction',
      { nativeEvent: { actionName: 'decrement' } },
    );
    await press('Save');
    expect(
      await screen.findByText("Couldn't update cover position"),
    ).toBeOnTheScreen();
    await waitFor(() =>
      expect(picture().props.contentPosition).toMatchObject({ top: '50%' }),
    );
  });

  it('keeps showing the copy on the phone once it has loaded', async () => {
    note.cover = { ...first };
    const answer = mockApi.getMockImplementation();
    let sendLink = () => {};
    const wait = new Promise<void>((resolve) => (sendLink = resolve));
    mockApi.mockImplementation(async (request) => {
      if (request.url.includes('/covers/')) await wait;
      return answer!(request);
    });
    await openNote();
    const saved = { uri: 'https://saved.invalid/c1', cacheKey: 'cover-c1' };
    expect(picture().props.source).toEqual(saved);
    await fireEvent(picture(), 'load');
    await act(async () => sendLink());
    expect(picture().props.source).toEqual(saved);
  });

  it('shows the copy without a connection, but changes nothing', async () => {
    note.cover = { ...first };
    const answer = mockApi.getMockImplementation();
    mockApi.mockImplementation((request) =>
      request.url.includes('/covers')
        ? Promise.reject(new TypeError('Network request failed'))
        : answer!(request),
    );
    mockIsConnected = false;
    await openNote();
    expect(picture().props.source).toMatchObject({ cacheKey: 'cover-c1' });
    // One that was never seen is only a plain band.
    await fireEvent(picture(), 'error');
    expect(screen.queryByText(/Could not load the cover/)).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Connect to change the cover' }),
    ).toBeDisabled();
  });

  it('can be added to projects and areas, but not to tasks', async () => {
    serve({ areas: [home], projects: [house], tasks: [task] });
    await openApp('/projects/p1');
    expect(
      await screen.findByRole('button', { name: 'Add cover' }),
    ).toBeOnTheScreen();
    await act(() => router.replace('/areas/r1'));
    await screen.findByDisplayValue('Home');
    expect(
      await screen.findByRole('button', { name: 'Add cover' }),
    ).toBeOnTheScreen();
    await act(() => router.replace('/tasks/a1'));
    await screen.findByDisplayValue('Buy milk');
    expect(screen.queryByRole('button', { name: 'Add cover' })).toBeNull();
  });
});

describe('attachments', () => {
  const manual = {
    id: 'f1',
    name: 'Boiler manual.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 2.4 * 1024 * 1024,
  };
  const choose = (...files: { name: string; size?: number }[]) =>
    jest.mocked(getDocumentAsync).mockResolvedValueOnce({
      canceled: false,
      assets: files.map(({ name, size = 2048 }) => ({
        uri: `copy of ${name}`,
        name,
        size,
        mimeType: 'application/pdf',
        lastModified: 0,
      })),
    });

  let note: Note;
  /** Answers to uploads, before they start to work. */
  let uploadErrors: Response[];
  /** The ID of each upload, and the fields it was sent with. */
  let uploaded: { id: string; fields: string[] }[];
  beforeEach(() => {
    startSession('token');
    note = { ...paint, attachments: [] };
    uploadErrors = [];
    uploaded = [];
    mockCanPreview = true;
    mockDownload.mockReset().mockResolvedValue(undefined);
    mockPreview.mockReset();
    mockDeleted.length = 0;
    serve({ notes: [note] });
    const answer = mockApi.getMockImplementation();
    mockApi.mockImplementation(async (request) => {
      const { pathname } = new URL(request.url);
      if (!pathname.startsWith('/attachments')) return answer!(request);
      const id = pathname.split('/')[2]!;
      if (request.method === 'PUT') {
        const text = await request.text();
        uploaded.push({
          id,
          fields: [...text.matchAll(/ name="(\w+)"/g)].map(([, name]) => name!),
        });
        const error = uploadErrors.shift();
        if (error) return error;
        const name = /name="name"\r\n\r\n(.*)\r\n/.exec(text)?.[1] ?? '';
        const added = { ...manual, id, name };
        note.attachments = [...note.attachments, added];
        return reply(200, added);
      }
      if (request.method === 'DELETE') {
        note.attachments = note.attachments.filter((item) => item.id !== id);
        return new Response(null, { status: 204 });
      }
      return reply(200, {
        url: `https://storage.test/${id}?signature=1`,
        expiresAt: time,
      });
    });
    // Uploads have their own time limit, so they do not use the client's.
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation((request) => mockApi(request as Request));
  });

  const openNote = async () => {
    await openApp();
    await openPage('Notes');
    await fireEvent.press(await screen.findByLabelText(/^Paint colours/));
    await screen.findByDisplayValue('Paint colours');
  };

  it('adds PDFs with their names, and removes the copies', async () => {
    await openNote();
    choose({ name: 'One.pdf' }, { name: 'a/b.pdf' });
    await press('Add attachments');
    expect(
      await screen.findByRole('button', { name: 'Open One.pdf, 2.4 MB' }),
    ).toBeOnTheScreen();
    expect(
      await screen.findByRole('button', { name: 'Open a_b.pdf, 2.4 MB' }),
    ).toBeOnTheScreen();
    expect(getDocumentAsync).toHaveBeenCalledWith({
      type: ['application/pdf'],
      multiple: true,
    });
    // The API needs the name first.
    expect(uploaded.map(({ fields }) => fields)).toEqual([
      ['name', 'file'],
      ['name', 'file'],
    ]);
    await waitFor(() =>
      expect(mockDeleted).toEqual(
        expect.arrayContaining(['copy of One.pdf', 'copy of a/b.pdf']),
      ),
    );
  });

  it('tries again with the same ID, and keeps the copy until then', async () => {
    await openNote();
    uploadErrors = [reply(500)];
    choose({ name: 'One.pdf' });
    await press('Add attachments');
    expect(
      await screen.findByText(/^Couldn't add One.pdf\. /),
    ).toBeOnTheScreen();
    expect(mockDeleted).not.toContain('copy of One.pdf');
    await press('Retry One.pdf');
    await screen.findByRole('button', { name: 'Open One.pdf, 2.4 MB' });
    expect(uploaded).toHaveLength(2);
    expect(uploaded[0]!.id).toBe(uploaded[1]!.id);
    await waitFor(() => expect(mockDeleted).toContain('copy of One.pdf'));
  });

  it('refuses a file that is too large without sending it', async () => {
    await openNote();
    choose({ name: 'Large.pdf', size: 20 * 1024 * 1024 + 1 });
    await press('Add attachments');
    expect(
      await screen.findByText(/Attachments can be up to 20 MB/),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Retry')).toBeNull();
    expect(uploaded).toEqual([]);
    await press('Dismiss Large.pdf');
    expect(mockDeleted).toContain('copy of Large.pdf');
  });

  it('says when a chosen file cannot be read, without its name', async () => {
    await openNote();
    jest
      .mocked(getDocumentAsync)
      .mockRejectedValueOnce(new Error('Failed to read /secret/name.pdf'));
    await press('Add attachments');
    expect(
      await screen.findByText('Android could not read what was chosen.'),
    ).toBeOnTheScreen();
    expect(captureException).not.toHaveBeenCalled();
  });

  it('opens one in another app', async () => {
    note.attachments = [manual];
    await openNote();
    await press('Open Boiler manual.pdf, 2.4 MB');
    await waitFor(() =>
      expect(mockPreview).toHaveBeenCalledWith(
        'cache/Attachments/f1/Boiler manual.pdf',
        'application/pdf',
      ),
    );
    expect(mockDownload.mock.calls[0]![0]).toBe(
      'https://storage.test/f1?signature=1',
    );
  });

  it('says when no app can open it', async () => {
    mockCanPreview = false;
    note.attachments = [manual];
    await openNote();
    await press('Open Boiler manual.pdf, 2.4 MB');
    expect(await screen.findByText(/^No app on this phone/)).toBeOnTheScreen();
    expect(mockPreview).not.toHaveBeenCalled();
  });

  it('says when it cannot be downloaded, without the link', async () => {
    mockDownload.mockRejectedValue(new Error('https://storage.test/f1'));
    note.attachments = [manual];
    await openNote();
    await press('Open Boiler manual.pdf, 2.4 MB');
    expect(
      await screen.findByText(/^It could not be downloaded/),
    ).toBeOnTheScreen();
    expect(captureException).not.toHaveBeenCalled();
  });

  it('opens nothing after leaving the screen', async () => {
    let finish = () => {};
    mockDownload.mockReturnValue(
      new Promise<void>((resolve) => (finish = resolve)),
    );
    note.attachments = [manual];
    await openNote();
    await press('Open Boiler manual.pdf, 2.4 MB');
    await waitFor(() => expect(mockDownload).toHaveBeenCalled());
    await act(() => router.back());
    const { signal } = mockDownload.mock.calls[0]![2] as {
      signal: AbortSignal;
    };
    await waitFor(() => expect(signal.aborted).toBe(true));
    await act(async () => finish());
    expect(mockPreview).not.toHaveBeenCalled();
  });

  it('deletes one after asking', async () => {
    note.attachments = [manual];
    await openNote();
    await press('Delete Boiler manual.pdf');
    expect(
      await screen.findByText(/^Boiler manual.pdf will be deleted/),
    ).toBeOnTheScreen();
    await press('Cancel');
    expect(note.attachments).toHaveLength(1);
    await press('Delete Boiler manual.pdf');
    await press('Delete attachment');
    await waitFor(() =>
      expect(screen.queryByText('Boiler manual.pdf')).toBeNull(),
    );
    expect(note.attachments).toEqual([]);
  });

  it('shows names without a connection, but changes nothing', async () => {
    note.attachments = [manual];
    mockIsConnected = false;
    await openNote();
    expect(screen.getByText('Boiler manual.pdf')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Connect to add attachments' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Delete Boiler manual.pdf' }),
    ).toBeDisabled();
  });

  it('adds no more than 20', async () => {
    note.attachments = Array.from({ length: 20 }, (_, index) => ({
      ...manual,
      id: `f${index}`,
    }));
    await openNote();
    expect(
      await screen.findByRole('button', { name: '20 attachments is the most' }),
    ).toBeDisabled();
  });
});
