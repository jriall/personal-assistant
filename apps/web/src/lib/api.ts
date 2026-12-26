import {
  createApiClient,
  type ApiError,
  type Area,
  type CreateArea,
  type CreateProject,
  type CreateTask,
  type ListAreas,
  type ListProjects,
  type ListTasks,
  type Project,
  type Session,
  type Task,
  type UpdateArea,
  type UpdateProject,
  type UpdateTask,
} from '@personal-assistant/api-client';

const client = createApiClient({ baseUrl: '/api' });

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const errorMessage = (error: Error) =>
  error instanceof RequestError
    ? error.message
    : // Its own message is the browser's wording for an unreachable server.
      'Could not reach the server. Please try again.';

function toError(response: Response, body: unknown) {
  const { message, fields } = (body ?? {}) as Partial<ApiError>;
  const details = fields?.flatMap((field) => field.messages).join('. ');
  // Server errors and unreachable servers have nothing useful to show.
  const text = response.status < 500 ? details || message : undefined;
  return new RequestError(
    text ?? 'Something went wrong. Please try again.',
    response.status,
  );
}

type Result<T> = { data?: T; error?: unknown; response: Response };

function unwrap<T>({ data, error, response }: Result<T>): T {
  if (!response.ok || data === undefined) throw toError(response, error);
  return data;
}

export async function getCurrentUser() {
  return unwrap(await client.GET('/auth/me'));
}

export async function signOut() {
  const { response, error } = await client.POST('/auth/sign-out');
  if (!response.ok) throw toError(response, error);
}

/** Where the user is signed in. */
export async function listSessions(): Promise<Session[]> {
  return unwrap(await client.GET('/sessions')).items;
}

export async function endSession(id: string) {
  const { response, error } = await client.DELETE('/sessions/{id}', {
    params: { path: { id } },
  });
  if (!response.ok) throw toError(response, error);
}

/** Without a view, includes finished and archived tasks. */
export async function listTasks(query: ListTasks): Promise<Task[]> {
  return unwrap(await client.GET('/tasks', { params: { query } })).items;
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

/** Includes archived projects, unless the query has a view. */
export async function listProjects(
  query: ListProjects = {},
): Promise<Project[]> {
  return unwrap(await client.GET('/projects', { params: { query } })).items;
}

/** Includes archived areas, unless the query has a view. */
export async function listAreas(query: ListAreas = {}): Promise<Area[]> {
  return unwrap(await client.GET('/areas', { params: { query } })).items;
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
