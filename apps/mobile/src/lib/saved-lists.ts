import type {
  Book,
  Note,
  RecurringTask,
  Task,
} from '@personal-assistant/api-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { Page } from '@personal-assistant/shared';
import type { InfiniteData, Query, QueryClient } from '@tanstack/react-query';
import type {
  PersistedClient,
  PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client';
import { File, Paths } from 'expo-file-system';
import { updateId } from 'expo-updates';
import { getSessionToken } from './session';

// A copy of the lists, to show without a connection. The cache folder is
// private to this app and is never backed up. Android may empty it when the
// phone runs out of space, which only means loading the lists again.
const file = new File(Paths.cache, 'saved-lists.json');

const DAY = 24 * 60 * 60 * 1000;
const startedAt = Date.now();

/** False for a copy from before the app was opened, which may be out of date. */
export const isFromThisRun = (updatedAt: number) => updatedAt >= startedAt;

/** The items of a list, whether it was loaded all at once or in pages. */
function itemsOf<Item>(data: unknown): Item[] | undefined {
  if (Array.isArray(data)) return data as Item[];
  if (typeof data !== 'object' || data === null || !('pages' in data))
    return undefined;
  return (data as InfiniteData<Page<Item>>).pages.flatMap(({ items }) => items);
}

/** For the greeting, which would otherwise change once the name had loaded. */
const isCurrentUser = ({ queryKey: [name], state }: Query) =>
  name === 'current-user' && state.data !== undefined;

const isRecentList = ({ queryKey: [name], state }: Query) =>
  [
    'tasks',
    'recurring-tasks',
    'projects',
    'areas',
    'books',
    'notes',
    'birthdays',
    'habits',
    'notifications',
  ].includes(String(name)) &&
  itemsOf(state.data) !== undefined &&
  // Otherwise every filter ever used would be kept.
  state.dataUpdatedAt > Date.now() - 30 * DAY;

/** A list whose last refresh failed is still worth keeping, but not its error. */
const withoutErrors = (client: PersistedClient): PersistedClient => ({
  ...client,
  clientState: {
    ...client.clientState,
    queries: client.clientState.queries.map((query) => ({
      ...query,
      state: {
        ...query.state,
        status: 'success',
        error: null,
        fetchFailureCount: 0,
        fetchFailureReason: null,
      },
    })),
  },
});

export const createPersistOptions = (): Omit<
  PersistQueryClientOptions,
  'queryClient'
> => ({
  persister: createAsyncStoragePersister({
    storage: {
      // Checked each time, so that a copy can neither be shown nor written
      // after signing out.
      getItem: async () =>
        getSessionToken() && file.exists ? file.textSync() : null,
      setItem: async (_, value) => {
        if (getSessionToken()) file.write(value);
      },
      removeItem: async () => deleteSavedLists(),
    },
    serialize: (client) => JSON.stringify(withoutErrors(client)),
  }),
  maxAge: Infinity,
  // A new version of the app may expect different data. Every build and every
  // update has its own ID, and the development app has none.
  buster: updateId ?? 'development',
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      isRecentList(query) || isCurrentUser(query),
    shouldDehydrateMutation: () => false,
  },
});

export function deleteSavedLists() {
  try {
    if (file.exists) file.delete();
  } catch {
    // Tried again the next time the app starts signed out.
  }
}

type Listed = {
  tasks: Task;
  'recurring-tasks': RecurringTask;
  books: Book;
  notes: Note;
};

/** The most recent copy of an item, such as a task, in any list. */
export function findInLists<Name extends keyof Listed>(
  queryClient: QueryClient,
  name: Name,
  id: string,
) {
  let found: { item: Listed[Name]; updatedAt: number } | undefined;
  for (const { state } of queryClient
    .getQueryCache()
    .findAll({ queryKey: [name] })) {
    const item = itemsOf<Listed[Name]>(state.data)?.find(
      (listed) => listed.id === id,
    );
    if (item && state.dataUpdatedAt > (found?.updatedAt ?? 0)) {
      found = { item, updatedAt: state.dataUpdatedAt };
    }
  }
  return found;
}
