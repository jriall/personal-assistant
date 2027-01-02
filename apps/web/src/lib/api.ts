import {
  createApiClient,
  type Area,
  type Birthday,
  type Book,
  type BookCounts,
  type Calendar,
  type ChooseCover,
  type ConnectionRequest,
  type CountBooks,
  type CountNotes,
  type CountProjects,
  type CountTasks,
  CoverItemType,
  type CreateArea,
  type CreateBirthday,
  type CreateHabit,
  type CreateBook,
  type CreateNote,
  type CreateProject,
  type CreateRecurringTask,
  type CreateTask,
  type CurrentUser,
  type UploadItemType,
  type ListAreas,
  type Habit,
  type HabitDays,
  type HabitDaysRange,
  type HabitResult,
  type HabitsHistory,
  type ListBirthdays,
  type ListHabits,
  type ListBooks,
  type ListNotes,
  type ListProjects,
  type ListRecurringTasks,
  type ListTasks,
  type Note,
  type NoteCounts,
  type Notification,
  type PlantaConnection,
  type PreviewDates,
  type Project,
  type ProjectCounts,
  type RecurringTask,
  type Search,
  type Session,
  type Task,
  type TaskCounts,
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
  ConnectionError,
  toFoundItems,
  toRequestError,
  type FoundItem,
  type Page,
  type Paging,
} from '@personal-assistant/shared';

const client = createApiClient({ baseUrl: '/api' });

// Browsers' own errors for an unreachable server are not written for users.
client.use({ onError: () => new ConnectionError() });

type Result<T> = { data?: T; error?: unknown; response: Response };

function unwrap<T>({ data, error, response }: Result<T>): T {
  if (!response.ok || data === undefined)
    throw toRequestError(response.status, error);
  return data;
}

export async function signOut() {
  const { response, error } = await client.POST('/auth/sign-out');
  if (!response.ok) throw toRequestError(response.status, error);
}

export async function getCurrentUser(): Promise<CurrentUser> {
  return unwrap(await client.GET('/auth/me'));
}

// Lists on screen ask for a page. Without a limit, the API returns everything.

/** Where the user is signed in. */
export async function listSessions(query: Paging): Promise<Page<Session>> {
  return unwrap(await client.GET('/sessions', { params: { query } }));
}

export async function endSession(id: string) {
  const { response, error } = await client.DELETE('/sessions/{id}', {
    params: { path: { id } },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

/** An app that is waiting for the user to let it connect. */
export async function getConnection(id: string): Promise<ConnectionRequest> {
  return unwrap(
    await client.GET('/connections/{id}', { params: { path: { id } } }),
  );
}

/** Returns where to send the browser, which goes back to the app. */
export async function approveConnection(id: string) {
  const params = { path: { id } };
  return unwrap(await client.POST('/connections/{id}/approve', { params })).url;
}

/** Returns where to send the browser, which goes back to the app. */
export async function cancelConnection(id: string) {
  const params = { path: { id } };
  return unwrap(await client.POST('/connections/{id}/cancel', { params })).url;
}

/** Without a view, includes finished and archived tasks. */
export async function listTasks(
  query: ListTasks & Paging,
): Promise<Page<Task>> {
  return unwrap(await client.GET('/tasks', { params: { query } }));
}

/** Every open task that is late or due in the next week, the soonest first. */
export async function listTasksDueSoon(): Promise<Task[]> {
  return unwrap(
    await client.GET('/tasks', { params: { query: { view: 'due_soon' } } }),
  ).items;
}

/** Every task that was done today, the latest first. */
export async function listTasksDoneToday(): Promise<Task[]> {
  return unwrap(
    await client.GET('/tasks', { params: { query: { view: 'done_today' } } }),
  ).items;
}

/** How many tasks each choice of a filter would list. */
export async function countTasks(query: CountTasks): Promise<TaskCounts> {
  return unwrap(await client.GET('/tasks/counts', { params: { query } }));
}

/** Also returns archived tasks. */
export async function getTask(id: string) {
  return unwrap(await client.GET('/tasks/{id}', { params: { path: { id } } }));
}

export async function createTask(body: CreateTask) {
  return unwrap(await client.POST('/tasks', { body }));
}

export async function updateTask(id: string, body: UpdateTask) {
  return unwrap(
    await client.PATCH('/tasks/{id}', { params: { path: { id } }, body }),
  );
}

export async function archiveTask(id: string) {
  return unwrap(
    await client.POST('/tasks/{id}/archive', { params: { path: { id } } }),
  );
}

export async function restoreTask(id: string) {
  return unwrap(
    await client.POST('/tasks/{id}/restore', { params: { path: { id } } }),
  );
}

/** Includes stopped ones, unless the query has a view. */
export async function listRecurringTasks(
  query: ListRecurringTasks & Paging,
): Promise<Page<RecurringTask>> {
  return unwrap(await client.GET('/recurring-tasks', { params: { query } }));
}

/** Every one that has not stopped, to count those in a project or area. */
export async function listActiveRecurringTasks(): Promise<RecurringTask[]> {
  return unwrap(
    await client.GET('/recurring-tasks', {
      params: { query: { view: 'active' } },
    }),
  ).items;
}

/** Also returns one that has stopped. */
export async function getRecurringTask(id: string) {
  return unwrap(
    await client.GET('/recurring-tasks/{id}', { params: { path: { id } } }),
  );
}

/** The next dates of a schedule, or of a change to an existing one. */
export async function previewDates(query: PreviewDates) {
  return unwrap(
    await client.GET('/recurring-tasks/dates', { params: { query } }),
  ).dates;
}

/** Trying again with the same ID cannot create it twice. */
export async function createRecurringTask(body: CreateRecurringTask) {
  return unwrap(await client.POST('/recurring-tasks', { body }));
}

export async function updateRecurringTask(
  id: string,
  body: UpdateRecurringTask,
) {
  return unwrap(
    await client.PATCH('/recurring-tasks/{id}', {
      params: { path: { id } },
      body,
    }),
  );
}

export async function pauseRecurringTask(id: string) {
  return unwrap(
    await client.POST('/recurring-tasks/{id}/pause', {
      params: { path: { id } },
    }),
  );
}

/** Without a date, the API uses the one that it suggests. */
export async function resumeRecurringTask(id: string, dueDate?: string) {
  return unwrap(
    await client.POST('/recurring-tasks/{id}/resume', {
      params: { path: { id } },
      body: { dueDate },
    }),
  );
}

/** Its upcoming task stays open as the last one, unless that is archived too. */
export async function stopRecurringTask(id: string, archiveCurrent = false) {
  return unwrap(
    await client.POST('/recurring-tasks/{id}/archive', {
      params: { path: { id } },
      body: { archiveCurrent },
    }),
  );
}

/** Without a date, the API uses the one that it suggests. */
export async function restoreRecurringTask(id: string, dueDate?: string) {
  return unwrap(
    await client.POST('/recurring-tasks/{id}/restore', {
      params: { path: { id } },
      body: { dueDate },
    }),
  );
}

/** Includes archived projects, unless the query has a view. */
export async function listProjects(
  query: ListProjects & Paging,
): Promise<Page<Project>> {
  return unwrap(await client.GET('/projects', { params: { query } }));
}

/** How many projects each choice of a filter would list. */
export async function countProjects(
  query: CountProjects,
): Promise<ProjectCounts> {
  return unwrap(await client.GET('/projects/counts', { params: { query } }));
}

/** Every project, including archived ones. */
export async function listAllProjects(): Promise<Project[]> {
  return unwrap(await client.GET('/projects')).items;
}

/** Includes archived areas, unless the query has a view. */
export async function listAreas(
  query: ListAreas & Paging,
): Promise<Page<Area>> {
  return unwrap(await client.GET('/areas', { params: { query } }));
}

/** Every area, including archived ones. */
export async function listAllAreas(): Promise<Area[]> {
  return unwrap(await client.GET('/areas')).items;
}

export async function createProject(body: CreateProject) {
  return unwrap(await client.POST('/projects', { body }));
}

export async function updateProject(id: string, body: UpdateProject) {
  return unwrap(
    await client.PATCH('/projects/{id}', { params: { path: { id } }, body }),
  );
}

export async function archiveProject(id: string) {
  return unwrap(
    await client.POST('/projects/{id}/archive', { params: { path: { id } } }),
  );
}

export async function restoreProject(id: string) {
  return unwrap(
    await client.POST('/projects/{id}/restore', { params: { path: { id } } }),
  );
}

export async function createArea(body: CreateArea) {
  return unwrap(await client.POST('/areas', { body }));
}

export async function updateArea(id: string, body: UpdateArea) {
  return unwrap(
    await client.PATCH('/areas/{id}', { params: { path: { id } }, body }),
  );
}

export async function archiveArea(id: string) {
  return unwrap(
    await client.POST('/areas/{id}/archive', { params: { path: { id } } }),
  );
}

export async function restoreArea(id: string) {
  return unwrap(
    await client.POST('/areas/{id}/restore', { params: { path: { id } } }),
  );
}

/** Includes archived books, unless the query has a view. */
export async function listBooks(
  query: ListBooks & Paging,
): Promise<Page<Book>> {
  return unwrap(await client.GET('/books', { params: { query } }));
}

/** How many books each choice of a filter would list. */
export async function countBooks(query: CountBooks): Promise<BookCounts> {
  return unwrap(await client.GET('/books/counts', { params: { query } }));
}

/** Also returns archived books. */
export async function getBook(id: string) {
  return unwrap(await client.GET('/books/{id}', { params: { path: { id } } }));
}

export async function createBook(body: CreateBook) {
  return unwrap(await client.POST('/books', { body }));
}

export async function updateBook(id: string, body: UpdateBook) {
  return unwrap(
    await client.PATCH('/books/{id}', { params: { path: { id } }, body }),
  );
}

/** Books on Open Library with a title like this one. */
export async function findBookMatches(title: string) {
  const { items } = unwrap(
    await client.POST('/book-covers/search', { body: { title } }),
  );
  return items;
}

/** The covers of a book on Open Library, and which one it uses. */
export async function getCoverChoices(id: string) {
  return unwrap(
    await client.GET('/books/{id}/cover-choices', { params: { path: { id } } }),
  );
}

/** Safe to send again with the same `coverId`. */
export async function chooseBookCover(id: string, body: ChooseCover) {
  return unwrap(
    await client.PUT('/books/{id}/open-library-cover', {
      params: { path: { id } },
      body,
    }),
  );
}

/** Returns the book, which is unchanged if no cover was found. */
export async function findBookCover(id: string) {
  return unwrap(
    await client.POST('/books/{id}/find-cover', { params: { path: { id } } }),
  );
}

export async function archiveBook(id: string) {
  return unwrap(
    await client.POST('/books/{id}/archive', { params: { path: { id } } }),
  );
}

export async function restoreBook(id: string) {
  return unwrap(
    await client.POST('/books/{id}/restore', { params: { path: { id } } }),
  );
}

/** Includes archived notes, unless the query has a view. */
export async function listNotes(
  query: ListNotes & Paging,
): Promise<Page<Note>> {
  return unwrap(await client.GET('/notes', { params: { query } }));
}

/** How many notes each choice of a filter would list. */
export async function countNotes(query: CountNotes): Promise<NoteCounts> {
  return unwrap(await client.GET('/notes/counts', { params: { query } }));
}

/** Also returns archived notes. */
export async function getNote(id: string) {
  return unwrap(await client.GET('/notes/{id}', { params: { path: { id } } }));
}

export async function createNote(body: CreateNote) {
  return unwrap(await client.POST('/notes', { body }));
}

export async function updateNote(id: string, body: UpdateNote) {
  return unwrap(
    await client.PATCH('/notes/{id}', { params: { path: { id } }, body }),
  );
}

export async function archiveNote(id: string) {
  return unwrap(
    await client.POST('/notes/{id}/archive', { params: { path: { id } } }),
  );
}

export async function restoreNote(id: string) {
  return unwrap(
    await client.POST('/notes/{id}/restore', { params: { path: { id } } }),
  );
}

/** The API stops every request but adding an attachment after 30 seconds. */
const UPLOAD_TIMEOUT = 30_000;

/** Trying again with the same ID cannot add the image twice. */
export async function addImage(
  itemType: UploadItemType,
  itemId: string,
  id: string,
  file: File,
) {
  return unwrap(
    await client.PUT('/images/{id}', {
      params: { path: { id }, query: { itemType, itemId } },
      // The spec can only describe a file as text.
      body: { file: '' },
      bodySerializer: () => {
        const form = new FormData();
        form.set('file', file);
        return form;
      },
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT),
    }),
  );
}

/** Links that let anyone see the images for 10 minutes. Never store or log. */
export async function getImageLinks(itemType: UploadItemType, itemId: string) {
  return unwrap(
    await client.GET('/images/links', {
      params: { query: { itemType, itemId } },
    }),
  );
}

export async function deleteImage(id: string) {
  const { response, error } = await client.DELETE('/images/{id}', {
    params: { path: { id } },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

/** Replaces any other cover. Trying again with the same ID is safe. */
export async function addCover(
  itemType: CoverItemType,
  itemId: string,
  id: string,
  file: File,
) {
  return unwrap(
    await client.PUT('/covers/{id}', {
      params: { path: { id }, query: { itemType, itemId } },
      // The spec can only describe a file as text.
      body: { file: '' },
      bodySerializer: () => {
        const form = new FormData();
        form.set('file', file);
        return form;
      },
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT),
    }),
  );
}

/** Links that let anyone see the cover for 10 minutes. Never store or log. */
export async function getCoverLink(id: string) {
  return unwrap(
    await client.GET('/covers/{id}/link', { params: { path: { id } } }),
  );
}

/** The same for the smaller copies of up to 100 covers. */
export async function getSmallCoverLinks(ids: string[]) {
  const { items } = unwrap(
    await client.GET('/covers/links', { params: { query: { ids } } }),
  );
  return items;
}

export async function moveCover(id: string, position: number) {
  return unwrap(
    await client.PATCH('/covers/{id}', {
      params: { path: { id } },
      body: { position },
    }),
  );
}

export async function removeCover(id: string) {
  const { response, error } = await client.DELETE('/covers/{id}', {
    params: { path: { id } },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

/** Trying again with the same ID cannot add the attachment twice. */
export async function addAttachment(
  itemType: UploadItemType,
  itemId: string,
  id: string,
  file: File,
  name: string,
) {
  return unwrap(
    await client.PUT('/attachments/{id}', {
      params: { path: { id }, query: { itemType, itemId } },
      // The spec can only describe a file as text.
      body: { name, file: '' },
      bodySerializer: () => {
        const form = new FormData();
        form.set('name', name);
        form.set('file', file);
        return form;
      },
      signal: AbortSignal.timeout(ATTACHMENT_TIMEOUT),
    }),
  );
}

/** Where a browser opens an attachment, which leads to a new link each time. */
export const attachmentUrl = (id: string) => `/api/attachments/${id}/open`;

export async function deleteAttachment(id: string) {
  const { response, error } = await client.DELETE('/attachments/{id}', {
    params: { path: { id } },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

/** Finds anything the user has, including what is finished or archived. */
export async function search(body: Search & Paging): Promise<Page<FoundItem>> {
  return toFoundItems(unwrap(await client.POST('/search', { body })));
}

export async function listBirthdays(
  query: ListBirthdays & Paging,
): Promise<Page<Birthday>> {
  return unwrap(await client.GET('/birthdays', { params: { query } }));
}

/** Every birthday, including archived ones. */
export async function listAllBirthdays(): Promise<Birthday[]> {
  return unwrap(await client.GET('/birthdays')).items;
}

export async function createBirthday(body: CreateBirthday) {
  return unwrap(await client.POST('/birthdays', { body }));
}

export async function updateBirthday(id: string, body: UpdateBirthday) {
  return unwrap(
    await client.PATCH('/birthdays/{id}', { params: { path: { id } }, body }),
  );
}

export async function archiveBirthday(id: string) {
  return unwrap(
    await client.POST('/birthdays/{id}/archive', { params: { path: { id } } }),
  );
}

export async function restoreBirthday(id: string) {
  return unwrap(
    await client.POST('/birthdays/{id}/restore', { params: { path: { id } } }),
  );
}

/** All of them, because they are shown in groups. Never a page. */
export async function listHabits(query: ListHabits): Promise<Habit[]> {
  return unwrap(await client.GET('/habits', { params: { query } })).items;
}

/** What was recorded on each day of every active habit. */
export async function listHabitDays(
  query: HabitDaysRange,
): Promise<HabitDays[]> {
  return unwrap(await client.GET('/habits/days', { params: { query } })).items;
}

export async function getHabit(id: string) {
  return unwrap(await client.GET('/habits/{id}', { params: { path: { id } } }));
}

/** What was recorded on each day of one habit, which can be archived. */
export async function getHabitDays(id: string, query: HabitDaysRange) {
  return unwrap(
    await client.GET('/habits/{id}/days', { params: { path: { id }, query } }),
  );
}

/** The last days, weeks or months of one habit, the oldest first. */
export async function getHabitResults(id: string): Promise<HabitResult[]> {
  return unwrap(
    await client.GET('/habits/{id}/history', { params: { path: { id } } }),
  ).results;
}

/** How consistent all active habits were, up to today. */
export async function getHabitsHistory(weeks: number): Promise<HabitsHistory> {
  return unwrap(
    await client.GET('/habits/history', { params: { query: { weeks } } }),
  );
}

export async function updateHabit(id: string, body: UpdateHabit) {
  return unwrap(
    await client.PATCH('/habits/{id}', { params: { path: { id } }, body }),
  );
}

export async function createHabit(body: CreateHabit) {
  return unwrap(await client.POST('/habits', { body }));
}

/** Sets the total of a day, instead of adding to it. */
export async function setHabitDay(id: string, date: string, amount: number) {
  return unwrap(
    await client.PUT('/habits/{id}/days/{date}', {
      params: { path: { id, date } },
      body: { amount },
    }),
  );
}

export async function pauseHabit(id: string) {
  return unwrap(
    await client.POST('/habits/{id}/pause', { params: { path: { id } } }),
  );
}

export async function resumeHabit(id: string) {
  return unwrap(
    await client.POST('/habits/{id}/resume', { params: { path: { id } } }),
  );
}

export async function archiveHabit(id: string) {
  return unwrap(
    await client.POST('/habits/{id}/archive', { params: { path: { id } } }),
  );
}

export async function restoreHabit(id: string) {
  return unwrap(
    await client.POST('/habits/{id}/restore', { params: { path: { id } } }),
  );
}

/** Every one not yet dismissed, the newest first. Never a page. */
/** Whether the app for looking after plants is connected. */
export async function getPlanta(): Promise<PlantaConnection> {
  return unwrap(await client.GET('/planta/connection'));
}

/** Takes a code from Planta's website, which works once. */
export async function connectPlanta(code: string): Promise<PlantaConnection> {
  return unwrap(await client.POST('/planta/connection', { body: { code } }));
}

export async function listNotifications(): Promise<Notification[]> {
  return unwrap(await client.GET('/notifications')).items;
}

/** Dismisses them for good. Trying again changes nothing. */
export async function dismissNotifications(ids: string[]) {
  const { response, error } = await client.POST('/notifications/dismiss', {
    body: { ids },
  });
  if (!response.ok) throw toRequestError(response.status, error);
}

/** Adds the task that a notification suggests, and dismisses it. */
export async function addNotificationTask(id: string) {
  return unwrap(
    await client.POST('/notifications/{id}/task', { params: { path: { id } } }),
  );
}

/** The shared calendar's events for the next week, if there is a calendar. */
export async function getCalendar(): Promise<Calendar> {
  return unwrap(await client.GET('/calendar'));
}

/** Null when there is none, such as in the evening. */
export async function getMorningBriefing(): Promise<string | null> {
  return unwrap(await client.GET('/morning-briefing')).text;
}

/** Null when there is no suggestion. The title goes in the body, like a location. */
export async function suggestArea(body: SuggestArea): Promise<string | null> {
  return unwrap(await client.POST('/area-suggestions', { body })).areaId;
}

/** The location goes in the body, because Cloud Run logs addresses. */
export async function getWeather(body: WeatherLocation): Promise<Weather> {
  return unwrap(await client.POST('/weather', { body }));
}
