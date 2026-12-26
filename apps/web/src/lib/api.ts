import {
  createApiClient,
  type ApiError,
  type Area,
  type CreateTask,
  type Project,
  type Task,
  type TaskView,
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

export async function listTasks(view: TaskView): Promise<Task[]> {
  return unwrap(await client.GET('/tasks', { params: { query: { view } } }))
    .items;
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

/** Includes archived projects. */
export async function listProjects(): Promise<Project[]> {
  return unwrap(await client.GET('/projects')).items;
}

/** Includes archived areas. */
export async function listAreas(): Promise<Area[]> {
  return unwrap(await client.GET('/areas')).items;
}
