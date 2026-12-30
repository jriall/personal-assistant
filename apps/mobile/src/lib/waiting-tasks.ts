import {
  ConnectionError,
  errorMessage,
  isRefusal,
  RequestError,
  UserError,
} from '@personal-assistant/shared';
import type { CreateTask } from '@personal-assistant/api-client';
import type { QueryClient } from '@tanstack/react-query';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { createTask } from './api';
import { reportError } from './error-reports';
import { affectedLists } from './item-changes';
import { getSessionToken } from './session';

/** A new task, whose ID was chosen here so that it can be sent again. */
export type NewTask = Required<CreateTask>;

/** What is saved in each file. */
type SavedTask = { task: NewTask; keptAt: string };

/**
 * A new task that the lists may not have yet. The rest is not saved, so a task
 * is sent again when the app next starts, which cannot create another.
 */
export type WaitingTask = SavedTask & {
  /** The API has it, but the lists have not been refreshed since. */
  isUploaded?: boolean;
  /** Why the API refused it. It is not sent again until it is changed. */
  refusal?: string;
};

/** How long the form waits for the API before closing. */
const PATIENCE = 5_000;

// This is the only copy of these tasks, so it is not in the cache, which Android
// may empty. `expo-secure-store` keeps this folder out of Android's backups.
const folder = new Directory(Paths.document, 'waiting-tasks');

// Read when first needed, by when errors can be reported.
let waiting: WaitingTask[] | undefined;
const listeners = new Set<() => void>();

const listFiles = () =>
  folder.exists ? folder.list().filter((file) => file instanceof File) : [];

function readSaved(): WaitingTask[] {
  let files: File[] = [];
  try {
    files = listFiles();
  } catch {
    reportError(new Error('Waiting tasks could not be listed'));
  }
  const saved = files
    .flatMap(readFile)
    .sort((a, b) => a.keptAt.localeCompare(b.keptAt));
  // Two have the same ID if the app stopped while replacing one.
  const newest = new Map(saved.map((entry) => [entry.task.id, entry]));
  return saved.filter((entry) => newest.get(entry.task.id) === entry);
}

function readFile(file: File): SavedTask[] {
  try {
    const saved: unknown = JSON.parse(file.textSync());
    if (isSavedTask(saved)) return [saved];
  } catch {
    // Reported below, because this error could repeat some of the task.
  }
  reportError(new Error('A waiting task could not be read'));
  return [];
}

function isSavedTask(value: unknown): value is SavedTask {
  const { task, keptAt } = (value ?? {}) as Partial<SavedTask>;
  return (
    typeof keptAt === 'string' &&
    typeof task?.id === 'string' &&
    typeof task.title === 'string'
  );
}

/** Oldest first. */
export const getWaitingTasks = () => (waiting ??= readSaved());

function setWaiting(value: WaitingTask[]) {
  waiting = value;
  listeners.forEach((listener) => listener());
}

export function subscribeToWaitingTasks(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useAllWaitingTasks = () =>
  useSyncExternalStore(subscribeToWaitingTasks, getWaitingTasks);

export const isUnsent = ({ isUploaded }: WaitingTask) => !isUploaded;

const find = (id: string) =>
  getWaitingTasks().find(({ task }) => task.id === id);

const update = (id: string, changes: Partial<WaitingTask>) =>
  setWaiting(
    getWaitingTasks().map((entry) =>
      entry.task.id === id ? { ...entry, ...changes } : entry,
    ),
  );

/** Saves a task, or replaces the one with its ID. Throws if it cannot. */
function save(task: NewTask, refusal?: string) {
  const saved: SavedTask = { task, keptAt: new Date().toISOString() };
  folder.create({ intermediates: true, idempotent: true });
  const older = filesOf(task.id);
  // Each version has its own file, so that if the app stops while writing one,
  // the version before it is still there.
  const name = `${task.id}_${saved.keptAt.replaceAll(/\D/g, '')}.json`;
  new File(folder, name).writeSync(JSON.stringify(saved));
  deleteFiles(older.filter((file) => file.name !== name));
  const others = getWaitingTasks().filter((entry) => entry.task.id !== task.id);
  setWaiting([...others, { ...saved, refusal }]);
}

const filesOf = (id: string) =>
  listFiles().filter(({ name }) => name.startsWith(`${id}_`));

function deleteFiles(files: File[]) {
  for (const file of files) {
    try {
      file.delete();
    } catch {
      // It would only be sent again, which creates nothing new.
    }
  }
}

export function forgetWaitingTasks(ids: string[]) {
  const isForgotten = ({ task }: WaitingTask) => ids.includes(task.id);
  if (!getWaitingTasks().some(isForgotten)) return;
  try {
    deleteFiles(ids.flatMap(filesOf));
  } catch {
    // The same as when one cannot be deleted.
  }
  setWaiting(getWaitingTasks().filter((entry) => !isForgotten(entry)));
}

/**
 * Creates a task. It is saved on the phone first, so that it cannot be lost
 * while it is being sent, and stays there if the API may not have it yet. Only
 * throws if it could not be saved, or the API refused it straight away.
 */
export async function createOrKeep(queryClient: QueryClient, task: NewTask) {
  const previous = find(task.id);
  save(task);
  await withPatience(sendWaitingTasks(queryClient));
  const refusal = find(task.id)?.refusal;
  if (refusal === undefined) return null;
  // The form stays open with this version, so only an earlier one is kept.
  if (previous) save(previous.task, refusal);
  else forgetWaitingTasks([task.id]);
  throw new UserError(refusal);
}

function withPatience(sent: Promise<void>) {
  let timer: ReturnType<typeof setTimeout>;
  const patience = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, PATIENCE);
  });
  return Promise.race([sent, patience]).finally(() => clearTimeout(timer));
}

let sending: Promise<void> | undefined;

/** Sends what is waiting, oldest first. Never fails: what is left stays. */
export const sendWaitingTasks = (queryClient: QueryClient) =>
  (sending ??= send(queryClient).finally(() => (sending = undefined)));

async function send(queryClient: QueryClient) {
  const tried = new Set<string>();
  while (await upload(tried)) {
    const uploaded = getWaitingTasks().filter((entry) => !isUnsent(entry));
    // Forgotten only once the lists have them, so that they do not disappear
    // in between.
    if (uploaded.length === 0 || !(await refreshLists(queryClient))) return;
    forgetWaitingTasks(uploaded.map(({ task }) => task.id));
    // Others may have been added in the meantime.
  }
}

/** Returns false if the API cannot be used, so there is no point going on. */
async function upload(tried: Set<string>) {
  while (getSessionToken()) {
    const next = getWaitingTasks().find(
      (entry) =>
        isUnsent(entry) &&
        entry.refusal === undefined &&
        !tried.has(entry.task.id),
    );
    if (!next) return true;
    const { id } = next.task;
    tried.add(id);
    try {
      await createTask(next.task);
      update(id, { isUploaded: true });
    } catch (error) {
      if (error instanceof ConnectionError) return false;
      if (isAlreadyCreated(error)) update(id, { isUploaded: true });
      else if (isFinal(error)) update(id, { refusal: errorMessage(error) });
      // Anything else may be a problem with this one only, so try the others.
      else reportError(error as Error);
    }
  }
  return false;
}

async function refreshLists(queryClient: QueryClient) {
  try {
    await Promise.all(
      affectedLists({ verb: 'create', item: 'task' }).map((name) =>
        queryClient.invalidateQueries(
          { queryKey: [name] },
          { throwOnError: true },
        ),
      ),
    );
    return true;
  } catch {
    // The list says so itself. This is tried again later.
    return false;
  }
}

/**
 * Its ID is used, but the API cannot show it. It was made to repeat on another
 * device, and is hidden for now.
 */
const isAlreadyCreated = (error: unknown) =>
  error instanceof RequestError && error.status === 409;

/** Whether the API would refuse it again. 401 only means signing in again. */
const isFinal = (error: unknown) =>
  isRefusal(error) && ![401, 408, 429].includes((error as RequestError).status);
