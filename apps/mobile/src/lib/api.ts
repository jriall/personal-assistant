import {
  createApiClient,
  type Area,
  type Birthday,
  type Book,
  type BookView,
  type ChooseCover,
  type Calendar,
  type CoverItemType,
  type CreateArea,
  type CreateBirthday,
  type CreateBook,
  type CreateHabit,
  type CreateNote,
  type CreateProject,
  type CreateRecurringTask,
  type CreateTask,
  type CurrentUser,
  type Habit,
  type HabitDays,
  type HabitDaysRange,
  type HabitResult,
  type HabitsHistory,
  type UploadItemType,
  type ListAreas,
  type ListBirthdays,
  type ListBooks,
  type ListNotes,
  type ListProjects,
  type ListRecurringTasks,
  type ListTasks,
  type Note,
  type PreviewDates,
  type Project,
  type PushTest,
  type RecurringTask,
  type Task,
  type TaskView,
  type UpdateArea,
  type UpdateBirthday,
  type UpdateBook,
  type UpdateHabit,
  type UpdateNote,
  type UpdateProject,
  type UpdateRecurringTask,
  type UpdateTask,
  type SuggestArea,
  type Weather,
  type WeatherLocation,
} from '@personal-assistant/api-client';
import {
  ATTACHMENT_TIMEOUT,
  calendarStaleTime,
  ConnectionError,
  toFoundItems,
  toRequestError,
  type FoundItem,
  type Page,
  type Paging,
} from '@personal-assistant/shared';
import { queryOptions } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { File } from 'expo-file-system';
import { getApiUrl } from './api-url';
import { fetchWithTimeout } from './fetch-with-timeout';
import { requestIdToken } from './google-sign-in';
import { endSession, getSessionToken, startSession } from './session';

export const apiUrl = getApiUrl(
  process.env.EXPO_PUBLIC_API_URL,
  Constants.expoConfig?.hostUri,
);

const client = createApiClient({
  baseUrl: apiUrl,
  // Only the request, because anything after it would set the time limit.
  fetch: (request) => fetchWithTimeout(request),
});

client.use({
  onRequest({ request }) {
    const token = getSessionToken();
    if (token) request.headers.set('Authorization', `Bearer ${token}`);
  },
  onResponse({ request, response }) {
    const token = getSessionToken();
    // A late reply about an earlier session must not end the current one.
    if (
      response.status === 401 &&
      token &&
      request.headers.get('Authorization') === `Bearer ${token}`
    ) {
      endSession();
    }
  },
  onError: () => new ConnectionError(),
});

type Result<T> = { data?: T; error?: unknown; response: Response };

function unwrap<T>({ data, error, response }: Result<T>): T {
  if (data === undefined) throw toRequestError(response.status, error);
  return data;
}

/** Lets the user choose a Google account, then starts a session with it. */
export async function signIn() {
  const idToken = await requestIdToken();
  const { token } = unwrap(
    await client.POST('/auth/google/id-token', {
      body: { idToken, deviceName: Constants.deviceName || 'Android phone' },
    }),
  );
  startSession(token);
}

export async function signOut() {
  const { error, response } = await client.POST('/auth/sign-out');
  // 401 means that the session had already ended.
  if (!response.ok && response.status !== 401)
    throw toRequestError(response.status, error);
  endSession();
}

/** Never log the address, or put it anywhere but in the body. */
export async function savePushAddress(address: string) {
  const { error, response } = await client.PUT('/push-address', {
    body: { address },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

export async function removePushAddress() {
  const { error, response } = await client.DELETE('/push-address');
  if (!response.ok) throw toRequestError(response.status, error);
}

export const sendPushTest = async (): Promise<PushTest> =>
  unwrap(await client.POST('/push-address/test'));

export const currentUserQuery = queryOptions({
  queryKey: ['current-user'],
  queryFn: async (): Promise<CurrentUser> =>
    unwrap(await client.GET('/auth/me')),
});

/** A list that is loaded a page at a time, for `usePagedList`. */
export type Pages<Item> = {
  /** Differs from that of the same list loaded all at once. */
  queryKey: (string | object)[];
  /** `isRefresh` is true if some of the list has already been loaded. */
  list: (paging: Paging, isRefresh: boolean) => Promise<Page<Item>>;
};

export const taskPages = (query: ListTasks): Pages<Task> => ({
  queryKey: ['tasks', 'pages', query],
  list: async (paging) =>
    unwrap(
      await client.GET('/tasks', {
        params: { query: { ...query, ...paging } },
      }),
    ),
});

/** Every matching task. Lists on screen use `taskPages`, except as a copy. */
export const tasksQuery = (query: ListTasks) =>
  queryOptions({
    queryKey: ['tasks', query],
    queryFn: async (): Promise<Task[]> =>
      unwrap(await client.GET('/tasks', { params: { query } })).items,
  });

/** How many tasks a project or area has, including finished ones. */
export const taskTotalQuery = (
  parent: { projectId: string } | { areaId: string },
) =>
  queryOptions({
    queryKey: ['tasks', 'total', parent],
    queryFn: async (): Promise<number> =>
      unwrap(
        await client.GET('/tasks', {
          params: { query: { view: 'active', ...parent, limit: 1 } },
        }),
      ).total,
  });

/**
 * Together these hold every open task, and are loaded ahead. Completed and
 * archived tasks keep growing, so they load only when opened.
 */
export const openTaskViews: TaskView[] = [
  'inbox',
  'next',
  'waiting',
  'scheduled',
  'someday',
];

/** Also finds archived tasks. */
export const taskQuery = (id: string) =>
  queryOptions({
    queryKey: ['tasks', id],
    queryFn: async (): Promise<Task> =>
      unwrap(await client.GET('/tasks/{id}', { params: { path: { id } } })),
  });

/** Every project, including archived ones, to show their names. */
export const projectsQuery = queryOptions({
  queryKey: ['projects'],
  queryFn: async (): Promise<Project[]> =>
    unwrap(await client.GET('/projects')).items,
});

/** Every area, including archived ones, to show their names. */
export const areasQuery = queryOptions({
  queryKey: ['areas'],
  queryFn: async (): Promise<Area[]> =>
    unwrap(await client.GET('/areas')).items,
});

export const createTask = async (body: CreateTask) =>
  unwrap(await client.POST('/tasks', { body }));

export const updateTask = async (id: string, body: UpdateTask) =>
  unwrap(await client.PATCH('/tasks/{id}', { params: { path: { id } }, body }));

export const archiveTask = async (id: string) =>
  unwrap(
    await client.POST('/tasks/{id}/archive', { params: { path: { id } } }),
  );

export const restoreTask = async (id: string) =>
  unwrap(
    await client.POST('/tasks/{id}/restore', { params: { path: { id } } }),
  );

export const recurringTaskPages = (
  query: ListRecurringTasks,
): Pages<RecurringTask> => ({
  queryKey: ['recurring-tasks', 'pages', query],
  list: async (paging) =>
    unwrap(
      await client.GET('/recurring-tasks', {
        params: { query: { ...query, ...paging } },
      }),
    ),
});

/** Every recurring task, including stopped ones, for the saved copy. */
export const recurringTasksQuery = queryOptions({
  queryKey: ['recurring-tasks'] as (string | object)[],
  queryFn: async (): Promise<RecurringTask[]> =>
    unwrap(await client.GET('/recurring-tasks')).items,
});

/** Every one that has not stopped, to count them. */
export const listActiveRecurringTasks = async () =>
  unwrap(
    await client.GET('/recurring-tasks', {
      params: { query: { view: 'active' } },
    }),
  ).items;

/** Also finds one that has stopped. */
export const getRecurringTask = async (id: string) =>
  unwrap(
    await client.GET('/recurring-tasks/{id}', { params: { path: { id } } }),
  );

export const recurringTaskQuery = (id: string) =>
  queryOptions({
    queryKey: ['recurring-tasks', id],
    queryFn: (): Promise<RecurringTask> => getRecurringTask(id),
  });

/** The next dates of a schedule, before it is saved. */
export const previewQuery = (query: PreviewDates) =>
  queryOptions({
    // Not a list of items, so it must not be saved on the phone with them.
    queryKey: ['recurring-dates', query],
    queryFn: async (): Promise<string[]> =>
      unwrap(await client.GET('/recurring-tasks/dates', { params: { query } }))
        .dates,
    // Finishing a task changes the answer.
    gcTime: 0,
  });

export const createRecurringTask = async (body: CreateRecurringTask) =>
  unwrap(await client.POST('/recurring-tasks', { body }));

export const updateRecurringTask = async (
  id: string,
  body: UpdateRecurringTask,
) =>
  unwrap(
    await client.PATCH('/recurring-tasks/{id}', {
      params: { path: { id } },
      body,
    }),
  );

export const pauseRecurringTask = async (id: string) =>
  unwrap(
    await client.POST('/recurring-tasks/{id}/pause', {
      params: { path: { id } },
    }),
  );

/** `dueDate` is when its next task is due, if it needs a date. */
export const resumeRecurringTask = async (id: string, dueDate?: string) =>
  unwrap(
    await client.POST('/recurring-tasks/{id}/resume', {
      params: { path: { id } },
      body: { dueDate },
    }),
  );

/** Its upcoming task stays open as the last one, unless that is archived too. */
export const stopRecurringTask = async (id: string, archiveCurrent = false) =>
  unwrap(
    await client.POST('/recurring-tasks/{id}/archive', {
      params: { path: { id } },
      body: { archiveCurrent },
    }),
  );

/** `dueDate` is when its next task is due, if it needs a date. */
export const restoreRecurringTask = async (id: string, dueDate?: string) =>
  unwrap(
    await client.POST('/recurring-tasks/{id}/restore', {
      params: { path: { id } },
      body: { dueDate },
    }),
  );

export const projectPages = (query: ListProjects): Pages<Project> => ({
  queryKey: ['projects', 'pages', query],
  list: async (paging) =>
    unwrap(
      await client.GET('/projects', {
        params: { query: { ...query, ...paging } },
      }),
    ),
});

/** Every matching project, for the saved copy. */
export const projectListQuery = (query: ListProjects) =>
  queryOptions({
    queryKey: ['projects', query],
    queryFn: async (): Promise<Project[]> =>
      unwrap(await client.GET('/projects', { params: { query } })).items,
  });

export const areaPages = (query: ListAreas): Pages<Area> => ({
  queryKey: ['areas', 'pages', query],
  list: async (paging) =>
    unwrap(
      await client.GET('/areas', {
        params: { query: { ...query, ...paging } },
      }),
    ),
});

/** Every matching area, for the saved copy. */
export const areaListQuery = (query: ListAreas) =>
  queryOptions({
    queryKey: ['areas', query],
    queryFn: async (): Promise<Area[]> =>
      unwrap(await client.GET('/areas', { params: { query } })).items,
  });

export const createProject = async (body: CreateProject) =>
  unwrap(await client.POST('/projects', { body }));

export const updateProject = async (id: string, body: UpdateProject) =>
  unwrap(
    await client.PATCH('/projects/{id}', { params: { path: { id } }, body }),
  );

export const archiveProject = async (id: string) =>
  unwrap(
    await client.POST('/projects/{id}/archive', { params: { path: { id } } }),
  );

export const restoreProject = async (id: string) =>
  unwrap(
    await client.POST('/projects/{id}/restore', { params: { path: { id } } }),
  );

export const createArea = async (body: CreateArea) =>
  unwrap(await client.POST('/areas', { body }));

export const updateArea = async (id: string, body: UpdateArea) =>
  unwrap(await client.PATCH('/areas/{id}', { params: { path: { id } }, body }));

export const archiveArea = async (id: string) =>
  unwrap(
    await client.POST('/areas/{id}/archive', { params: { path: { id } } }),
  );

export const restoreArea = async (id: string) =>
  unwrap(
    await client.POST('/areas/{id}/restore', { params: { path: { id } } }),
  );

export const bookPages = (query: ListBooks): Pages<Book> => ({
  queryKey: ['books', 'pages', query],
  list: async (paging) =>
    unwrap(
      await client.GET('/books', {
        params: { query: { ...query, ...paging } },
      }),
    ),
});

/** Every matching book, for the saved copy. */
export const booksQuery = (query: ListBooks) =>
  queryOptions({
    queryKey: ['books', query],
    queryFn: async (): Promise<Book[]> =>
      unwrap(await client.GET('/books', { params: { query } })).items,
  });

/**
 * Every list of books is loaded ahead, unlike those of finished tasks, because
 * there are far fewer of them. The screens of areas use the active one.
 */
export const savedBookViews: BookView[] = [
  'reading',
  'want_to_read',
  'read',
  'archived',
  'active',
];

/** Also finds archived books. */
export const bookQuery = (id: string) =>
  queryOptions({
    queryKey: ['books', id],
    queryFn: async (): Promise<Book> =>
      unwrap(await client.GET('/books/{id}', { params: { path: { id } } })),
  });

export const createBook = async (body: CreateBook) =>
  unwrap(await client.POST('/books', { body }));

export const updateBook = async (id: string, body: UpdateBook) =>
  unwrap(await client.PATCH('/books/{id}', { params: { path: { id } }, body }));

/** Books on Open Library with a title like this one. */
export const findBookMatches = async (title: string) =>
  unwrap(await client.POST('/book-covers/search', { body: { title } })).items;

/** The covers of a book on Open Library, and which one it uses. */
export const getCoverChoices = async (id: string) =>
  unwrap(
    await client.GET('/books/{id}/cover-choices', { params: { path: { id } } }),
  );

/** Safe to send again with the same `coverId`. */
export const chooseBookCover = async (id: string, body: ChooseCover) =>
  unwrap(
    await client.PUT('/books/{id}/open-library-cover', {
      params: { path: { id } },
      body,
    }),
  );

/** Returns the book, which is unchanged if no cover was found. */
export const findBookCover = async (id: string) =>
  unwrap(
    await client.POST('/books/{id}/find-cover', { params: { path: { id } } }),
  );

/** Where to load a cover to choose from, which is not behind a link. */
export const coverPreviewSource = (coverId: number) => ({
  uri: `${apiUrl}/book-covers/previews/${coverId}`,
  headers: { Authorization: `Bearer ${getSessionToken() ?? ''}` },
});

export const archiveBook = async (id: string) =>
  unwrap(
    await client.POST('/books/{id}/archive', { params: { path: { id } } }),
  );

export const restoreBook = async (id: string) =>
  unwrap(
    await client.POST('/books/{id}/restore', { params: { path: { id } } }),
  );

export const notePages = (query: ListNotes): Pages<Note> => ({
  queryKey: ['notes', 'pages', query],
  list: async (paging) =>
    unwrap(
      await client.GET('/notes', {
        params: { query: { ...query, ...paging } },
      }),
    ),
});

/** Every matching note, for the saved copy. */
export const notesQuery = (query: ListNotes) =>
  queryOptions({
    queryKey: ['notes', query],
    queryFn: async (): Promise<Note[]> =>
      unwrap(await client.GET('/notes', { params: { query } })).items,
  });

/**
 * The notes that are loaded ahead. Archived ones keep growing, so they load only
 * when opened.
 */
export const savedNotesQuery = notesQuery({ view: 'active' });

/** Also finds archived notes. */
export const noteQuery = (id: string) =>
  queryOptions({
    queryKey: ['notes', id],
    queryFn: async (): Promise<Note> =>
      unwrap(await client.GET('/notes/{id}', { params: { path: { id } } })),
  });

export const createNote = async (body: CreateNote) =>
  unwrap(await client.POST('/notes', { body }));

export const updateNote = async (id: string, body: UpdateNote) =>
  unwrap(await client.PATCH('/notes/{id}', { params: { path: { id } }, body }));

export const archiveNote = async (id: string) =>
  unwrap(
    await client.POST('/notes/{id}/archive', { params: { path: { id } } }),
  );

export const restoreNote = async (id: string) =>
  unwrap(
    await client.POST('/notes/{id}/restore', { params: { path: { id } } }),
  );

export const birthdayPages = (query: ListBirthdays): Pages<Birthday> => ({
  queryKey: ['birthdays', 'pages', query],
  list: async (paging) =>
    unwrap(
      await client.GET('/birthdays', {
        params: { query: { ...query, ...paging } },
      }),
    ),
});

/** Every birthday, including archived ones, for the saved copy. */
export const birthdaysQuery = queryOptions({
  queryKey: ['birthdays'] as (string | object)[],
  queryFn: async (): Promise<Birthday[]> =>
    unwrap(await client.GET('/birthdays')).items,
});

export const createBirthday = async (body: CreateBirthday) =>
  unwrap(await client.POST('/birthdays', { body }));

export const updateBirthday = async (id: string, body: UpdateBirthday) =>
  unwrap(
    await client.PATCH('/birthdays/{id}', { params: { path: { id } }, body }),
  );

export const archiveBirthday = async (id: string) =>
  unwrap(
    await client.POST('/birthdays/{id}/archive', { params: { path: { id } } }),
  );

export const restoreBirthday = async (id: string) =>
  unwrap(
    await client.POST('/birthdays/{id}/restore', { params: { path: { id } } }),
  );

/**
 * Every habit with its progress, including archived ones. Never a page, because
 * there are few. The progress is about the day that it was loaded, so read this
 * with `useLoadedToday`.
 */
export const habitsQuery = queryOptions({
  queryKey: ['habits'] as (string | object)[],
  queryFn: async (): Promise<Habit[]> =>
    unwrap(await client.GET('/habits')).items,
});

/** What was recorded on each day of the active habits. */
export const habitDaysQuery = (query: HabitDaysRange) =>
  queryOptions({
    queryKey: ['habits', 'days', query],
    queryFn: async (): Promise<HabitDays[]> =>
      unwrap(await client.GET('/habits/days', { params: { query } })).items,
  });

/** The results in the chart of one habit. */
export const habitResultsQuery = (id: string) =>
  queryOptions({
    queryKey: ['habits', 'results', id],
    queryFn: async (): Promise<HabitResult[]> =>
      unwrap(
        await client.GET('/habits/{id}/history', { params: { path: { id } } }),
      ).results,
  });

/** What was recorded on each day of one habit, which can be archived. */
export const daysOfHabitQuery = (id: string, query: HabitDaysRange) =>
  queryOptions({
    queryKey: ['habits', 'days-of', id, query],
    queryFn: async (): Promise<HabitDays> =>
      unwrap(
        await client.GET('/habits/{id}/days', {
          params: { path: { id }, query },
        }),
      ),
  });

/** How consistent the active habits were over some weeks. */
export const habitsHistoryQuery = (weeks: number) =>
  queryOptions({
    queryKey: ['habits', 'history', weeks],
    queryFn: async (): Promise<HabitsHistory> =>
      unwrap(
        await client.GET('/habits/history', { params: { query: { weeks } } }),
      ),
  });

export const createHabit = async (body: CreateHabit) =>
  unwrap(await client.POST('/habits', { body }));

export const updateHabit = async (id: string, body: UpdateHabit) =>
  unwrap(
    await client.PATCH('/habits/{id}', { params: { path: { id } }, body }),
  );

/** Sets the total of a day, so sending it again is safe. */
export const setHabitDay = async (id: string, date: string, amount: number) =>
  unwrap(
    await client.PUT('/habits/{id}/days/{date}', {
      params: { path: { id, date } },
      body: { amount },
    }),
  );

export const pauseHabit = async (id: string) =>
  unwrap(await client.POST('/habits/{id}/pause', { params: { path: { id } } }));

export const resumeHabit = async (id: string) =>
  unwrap(
    await client.POST('/habits/{id}/resume', { params: { path: { id } } }),
  );

export const archiveHabit = async (id: string) =>
  unwrap(
    await client.POST('/habits/{id}/archive', { params: { path: { id } } }),
  );

export const restoreHabit = async (id: string) =>
  unwrap(
    await client.POST('/habits/{id}/restore', { params: { path: { id } } }),
  );

/** Every one not yet dismissed, the newest first. Never a page. */
export const notificationsQuery = queryOptions({
  queryKey: ['notifications'],
  queryFn: async () => unwrap(await client.GET('/notifications')).items,
});

/** Dismisses them for good. Trying again changes nothing. */
export async function dismissNotifications(ids: string[]) {
  const { response, error } = await client.POST('/notifications/dismiss', {
    body: { ids },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

/** Adds the task that a notification suggests, and dismisses it. */
export const addNotificationTask = async (id: string) =>
  unwrap(
    await client.POST('/notifications/{id}/task', { params: { path: { id } } }),
  );

/**
 * The shared calendar, for the homepage. It is only ever kept in memory: it must
 * not be one of the lists that `saved-lists.ts` saves.
 */
export const calendarQuery = queryOptions({
  queryKey: ['calendar'],
  queryFn: async (): Promise<Calendar> => unwrap(await client.GET('/calendar')),
  staleTime: ({ state }) => calendarStaleTime(state.data),
});

/**
 * What Claude wrote about the day, or null when there is none, such as in the
 * evening. It can repeat events, so it is only ever kept in memory too.
 */
export const morningBriefingQuery = (today: string) =>
  queryOptions({
    queryKey: ['morning-briefing', today],
    queryFn: async (): Promise<string | null> =>
      unwrap(await client.GET('/morning-briefing')).text,
    // It would only keep the placeholder there for longer.
    retry: false,
  });

/** Null when there is no suggestion. The title goes in the body, like a location. */
export const suggestArea = async (body: SuggestArea): Promise<string | null> =>
  unwrap(await client.POST('/area-suggestions', { body })).areaId;

/** The location goes in the body, because Cloud Run logs addresses. */
export const getWeather = async (body: WeatherLocation): Promise<Weather> =>
  unwrap(await client.POST('/weather', { body }));

/** Uploads can be slow, but the API stops those of images after 30 seconds. */
const UPLOAD_TIMEOUT = 30_000;

/** Adds the image in a file. The same ID can safely be sent again. */
export async function addImage(
  itemType: UploadItemType,
  itemId: string,
  id: string,
  uri: string,
) {
  return unwrap(
    await client.PUT('/images/{id}', {
      params: { path: { id }, query: { itemType, itemId } },
      // The spec can only describe a file as text.
      body: { file: '' },
      bodySerializer: () => {
        const form = new FormData();
        form.append('file', new File(uri));
        return form;
      },
      fetch: (request) => fetchWithTimeout(request, UPLOAD_TIMEOUT),
    }),
  );
}

/** Anyone who has a link can see the image, so never save or log them. */
export const getImageLinks = async (itemType: UploadItemType, itemId: string) =>
  unwrap(
    await client.GET('/images/links', {
      params: { query: { itemType, itemId } },
    }),
  );

export async function deleteImage(id: string) {
  const { response, error } = await client.DELETE('/images/{id}', {
    params: { path: { id } },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

/** Replaces any other cover. The same ID can safely be sent again. */
export async function addCover(
  itemType: CoverItemType,
  itemId: string,
  id: string,
  uri: string,
) {
  return unwrap(
    await client.PUT('/covers/{id}', {
      params: { path: { id }, query: { itemType, itemId } },
      // The spec can only describe a file as text.
      body: { file: '' },
      bodySerializer: () => {
        const form = new FormData();
        form.append('file', new File(uri));
        return form;
      },
      fetch: (request) => fetchWithTimeout(request, UPLOAD_TIMEOUT),
    }),
  );
}

/** Anyone who has a link can see the cover, so never save or log them. */
export const getCoverLink = async (id: string) =>
  unwrap(await client.GET('/covers/{id}/link', { params: { path: { id } } }));

/** Links to the smaller copies of many covers, leaving out any that are gone. */
export const getSmallCoverLinks = async (ids: string[]) =>
  unwrap(await client.GET('/covers/links', { params: { query: { ids } } }))
    .items;

export const moveCover = async (id: string, position: number) =>
  unwrap(
    await client.PATCH('/covers/{id}', {
      params: { path: { id } },
      body: { position },
    }),
  );

export async function removeCover(id: string) {
  const { response, error } = await client.DELETE('/covers/{id}', {
    params: { path: { id } },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

/** Adds the attachment in a file. The same ID can safely be sent again. */
export async function addAttachment(
  itemType: UploadItemType,
  itemId: string,
  id: string,
  uri: string,
  name: string,
) {
  return unwrap(
    await client.PUT('/attachments/{id}', {
      params: { path: { id }, query: { itemType, itemId } },
      // The spec can only describe a file as text.
      body: { name, file: '' },
      bodySerializer: () => {
        const form = new FormData();
        // First, because the API reads them in order.
        form.append('name', name);
        form.append('file', new File(uri));
        return form;
      },
      fetch: (request) => fetchWithTimeout(request, ATTACHMENT_TIMEOUT),
    }),
  );
}

/** Anyone who has the link can see the file, so never save or log it. */
export const getAttachmentLink = async (id: string) =>
  unwrap(
    await client.GET('/attachments/{id}/link', { params: { path: { id } } }),
  );

export async function deleteAttachment(id: string) {
  const { response, error } = await client.DELETE('/attachments/{id}', {
    params: { path: { id } },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

/** Everything that matches, including what is finished or archived. */
export const searchPages = (text: string): Pages<FoundItem> => ({
  queryKey: ['search', text],
  list: async (paging, isRefresh) =>
    toFoundItems(
      unwrap(
        await client.POST('/search', {
          body: { text, isRefresh, ...paging },
        }),
      ),
    ),
});
