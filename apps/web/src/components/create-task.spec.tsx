// @vitest-environment jsdom
import type { Area, Project, Task } from '@personal-assistant/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createTask, suggestArea } from '@/lib/api';
import { CreateTask } from './create-task';

vi.mock('@/lib/api');
// The editor is large, and nothing here is about it.
vi.mock('@/components/description', () => ({ DescriptionField: () => null }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({}),
  usePathname: () => '/tasks',
  useSearchParams: () => new URLSearchParams(),
}));

const areas = [
  { id: 'garden', name: 'Garden', archivedAt: null },
  { id: 'work', name: 'Work', archivedAt: null },
] as Area[];
const projects = [
  { id: 'shed', name: 'Shed', areaId: null, archivedAt: null },
] as Project[];

let root: Root;
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time));
const field = (id: string) => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`There is no ${id}`);
  return found;
};
const suggestion = () =>
  document.querySelector<HTMLButtonElement>('[aria-label^="Use suggested"]');

async function open(
  props: Partial<Parameters<typeof CreateTask>[0]> = {},
): Promise<void> {
  await act(() =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <CreateTask
          startsOpen
          action="inbox"
          projects={projects}
          areas={areas}
          {...props}
        />
      </QueryClientProvider>,
    ),
  );
}

async function type(title: string) {
  const input = field('title') as HTMLInputElement;
  // React only notices a change made through the browser's own setter.
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set?.call(input, title);
  await act(() => input.dispatchEvent(new Event('input', { bubbles: true })));
}

const submit = () =>
  act(() =>
    document
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
  );

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.mocked(suggestArea).mockReset().mockResolvedValue('garden');
  vi.mocked(createTask)
    .mockReset()
    .mockResolvedValue({} as Task);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(() => root.unmount());
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('fills in a suggested area only once it is pressed', async () => {
  await open();
  await type('Mow lawn');
  await wait(600);
  expect(suggestion()?.getAttribute('aria-label')).toBe(
    'Use suggested area, Garden',
  );
  expect(document.querySelector('[role="status"]')?.textContent).toBe(
    'Suggested: Garden',
  );
  expect(field('area').textContent).not.toContain('Garden');

  await act(() => suggestion()?.click());
  expect(field('area').textContent).toContain('Garden');
  expect(suggestion()).toBeNull();

  // It was chosen, so nothing more is asked.
  await type('Send report');
  await wait(600);
  expect(suggestArea).toHaveBeenCalledOnce();

  await submit();
  const [sent] = vi.mocked(createTask).mock.calls[0] ?? [];
  const [asked] = vi.mocked(suggestArea).mock.calls[0] ?? [];
  expect(sent).toMatchObject({ title: 'Send report', areaId: 'garden' });
  expect(asked).toEqual({ taskId: sent?.id, title: 'Mow lawn' });
});

it('creates the task without an area when the suggestion is ignored', async () => {
  await open();
  await type('Mow lawn');
  await wait(600);
  expect(suggestion()).not.toBeNull();
  await submit();
  expect(createTask).toHaveBeenCalledWith(
    expect.objectContaining({ areaId: null }),
    expect.anything(),
  );
});

it('does not wait for a suggestion, and ignores a late one', async () => {
  let answer: (areaId: string | null) => void = () => undefined;
  vi.mocked(suggestArea).mockReturnValue(
    new Promise((resolve) => (answer = resolve)),
  );
  // Never finishes, so the form stays open.
  vi.mocked(createTask).mockReturnValue(new Promise(() => undefined));
  await open();
  await type('Mow lawn');
  await wait(600);
  await submit();
  expect(createTask).toHaveBeenCalledOnce();
  await act(() => answer('garden'));
  expect(suggestion()).toBeNull();
});

it.each([{ areaId: 'work' }, { projectId: 'shed' }])(
  'asks nothing when the form starts with %j',
  async (props) => {
    await open(props);
    await type('Mow lawn');
    await wait(600);
    expect(suggestArea).not.toHaveBeenCalled();
  },
);

it.each([
  ['there is none', () => Promise.resolve(null)],
  ['it is not in the list of areas', () => Promise.resolve('new')],
  ['it fails', () => Promise.reject(new Error('Offline'))],
])('shows nothing when %s', async (_, answer) => {
  vi.mocked(suggestArea).mockImplementation(answer);
  await open();
  await type('Mow lawn');
  await wait(600);
  expect(suggestArea).toHaveBeenCalledOnce();
  expect(suggestion()).toBeNull();
});
