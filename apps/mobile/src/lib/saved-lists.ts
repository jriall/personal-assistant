import type { Task } from '@personal-assistant/api-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { Query, QueryClient } from '@tanstack/react-query';
import type {
  PersistedClient,
  PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { getSessionToken } from './session';

// A copy of the lists, to show without a connection. The cache folder is
// private to this app and is never backed up. Android may empty it when the
// phone runs out of space, which only means loading the lists again.
const file = new File(Paths.cache, 'saved-lists.json');

const DAY = 24 * 60 * 60 * 1000;
const startedAt = Date.now();

/** False for a copy from before the app was opened, which may be out of date. */
export const isFromThisRun = (updatedAt: number) => updatedAt >= startedAt;

const isRecentList = ({ queryKey: [name], state }: Query) =>
  ['tasks', 'projects', 'areas'].includes(String(name)) &&
  Array.isArray(state.data) &&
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
  // A new version of the app may expect different data.
  buster: String(Constants.expoConfig?.extra?.commit ?? 'development'),
  dehydrateOptions: {
    shouldDehydrateQuery: isRecentList,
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

/** The most recent copy of a task in any list. */
export function findInLists(queryClient: QueryClient, id: string) {
  let found: { task: Task; updatedAt: number } | undefined;
  for (const { state } of queryClient
    .getQueryCache()
    .findAll({ queryKey: ['tasks'] })) {
    const task =
      Array.isArray(state.data) &&
      (state.data as Task[]).find((item) => item.id === id);
    if (task && state.dataUpdatedAt > (found?.updatedAt ?? 0)) {
      found = { task, updatedAt: state.dataUpdatedAt };
    }
  }
  return found;
}
