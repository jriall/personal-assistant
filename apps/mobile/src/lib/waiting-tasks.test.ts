import { reportError } from './error-reports';
import type * as WaitingTasks from './waiting-tasks';

const mockFiles = new Map<string, string>();
jest.mock('expo-file-system', () => {
  class Directory {
    exists = true;
    create = () => undefined;
    list = () => [...mockFiles.keys()].map((name) => new File(this, name));
  }
  class File {
    name: string;
    constructor(_: Directory, name: string) {
      this.name = name;
    }
    textSync = () => mockFiles.get(this.name);
    writeSync = (text: string) => mockFiles.set(this.name, text);
    delete = () => mockFiles.delete(this.name);
  }
  return { Paths: { document: 'document' }, Directory, File };
});
jest.mock('./error-reports', () => ({ reportError: jest.fn() }));
jest.mock('./api', () => ({ createTask: jest.fn() }));
jest.mock('./session', () => ({ getSessionToken: () => null }));

/** What the app finds when it starts. */
function start() {
  let tasks: typeof WaitingTasks | undefined;
  jest.isolateModules(() => {
    tasks = jest.requireActual<typeof WaitingTasks>('./waiting-tasks');
  });
  if (!tasks) throw new Error('Not loaded');
  return tasks;
}

const saved = (id: string, title: string, day: number) =>
  JSON.stringify({ task: { id, title }, keptAt: `2026-07-0${day}T09:00:00Z` });
const titles = () =>
  start()
    .getWaitingTasks()
    .map(({ task }) => task.title);

beforeEach(() => {
  mockFiles.clear();
  jest.mocked(reportError).mockClear();
});

it('reads the oldest first, and only the newest version of each', () => {
  mockFiles.set('a_2.json', saved('a', 'Call the dentist', 3));
  mockFiles.set('a_1.json', saved('a', 'Dentist', 1));
  mockFiles.set('b_1.json', saved('b', 'Plumber', 2));
  expect(titles()).toEqual(['Plumber', 'Call the dentist']);
});

it.each([
  ['stops halfway', saved('b', 'Plumber', 2).slice(0, 40)],
  ['has no date', JSON.stringify({ task: { id: 'b', title: 'Plumber' } })],
  ['is empty', 'null'],
])('reads the others when a file %s, and reports it', (_, text) => {
  mockFiles.set('a_1.json', saved('a', 'Dentist', 1));
  mockFiles.set('b_1.json', text);
  expect(titles()).toEqual(['Dentist']);
  expect(reportError).toHaveBeenCalledTimes(1);
  // Never what was in it.
  expect(reportError).toHaveBeenCalledWith(
    new Error('A waiting task could not be read'),
  );
});
