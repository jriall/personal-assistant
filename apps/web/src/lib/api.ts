import {
  createApiClient,
  type ApiError,
  type Task,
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

export async function listTasks(): Promise<Task[]> {
  return unwrap(await client.GET('/tasks')).items;
}

export async function createTask(title: string) {
  return unwrap(await client.POST('/tasks', { body: { title } }));
}

export async function updateTask(
  id: string,
  body: { title: string; description: string | null },
) {
  return unwrap(
    await client.PATCH('/tasks/{id}', { params: { path: { id } }, body }),
  );
}

export async function archiveTask(id: string) {
  return unwrap(
    await client.POST('/tasks/{id}/archive', { params: { path: { id } } }),
  );
}
