// @vitest-environment jsdom
import type { Cover as ItemCover } from '@personal-assistant/api-client';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useCoverEditor } from '@/hooks/use-cover-editor';
import { addCover, getCoverLink, moveCover, removeCover } from '@/lib/api';
import { AddCoverButton, Cover } from './cover';
import { toast } from './ui/toast';

vi.mock('@/lib/api');

/** What the API has. */
let saved: ItemCover | null;
let root: Root;

const first: ItemCover = {
  id: 'first',
  width: 2400,
  height: 1600,
  position: 50,
};
const photo = (name = 'photo.jpg', type = 'image/jpeg') =>
  new File(['photo'], name, { type });

const findButton = (label: string) =>
  [...document.querySelectorAll('button')].find(
    (element) =>
      (element.getAttribute('aria-label') ?? element.textContent) === label,
  );
const waitForButton = (label: string) =>
  vi.waitFor(() => {
    const button = findButton(label);
    if (!button) throw new Error(`There is no button called ${label}`);
    return button;
  });
const click = async (label: string) => (await waitForButton(label)).click();
const question = () =>
  document.querySelector('[role=alertdialog] h2')?.textContent;
const slider = () =>
  vi.waitFor(() => {
    const element = document.querySelector<HTMLElement>('[role=slider]');
    if (!element) throw new Error('The cover is not being moved');
    return element;
  });
const press = async (...keys: string[]) => {
  for (const key of keys) {
    const element = await slider();
    element.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  }
};
const shownPosition = () => document.querySelector('img')?.style.objectPosition;

function choose(file: File) {
  const input = document.querySelector<HTMLInputElement>('input[type=file]');
  if (!input) throw new Error('There is no way to choose a file');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  // jsdom would refuse to clear files that were put there by hand.
  Object.defineProperty(input, 'value', { value: '', writable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function Page() {
  const { data } = useQuery({
    queryKey: ['notes', 'n1'],
    queryFn: () => Promise.resolve({ id: 'n1', cover: saved }),
  });
  return data && <Editor note={data} />;
}

function Editor({ note }: { note: { id: string; cover: ItemCover | null } }) {
  const editor = useCoverEditor('note', note);
  return (
    <>
      <Cover editor={editor} />
      <AddCoverButton editor={editor} />
    </>
  );
}

function show(cover: ItemCover | null) {
  saved = cover;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  root.render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.mocked(getCoverLink).mockImplementation((id) =>
    Promise.resolve({
      expiresAt: '2027-01-01T00:00:00Z',
      url: `https://images.test/${id}/image.webp`,
      thumbnailUrl: `https://images.test/${id}/thumbnail.webp`,
    }),
  );
  vi.mocked(addCover).mockImplementation((_kind, _itemId, id) => {
    saved = { ...first, id };
    return Promise.resolve(saved);
  });
  vi.mocked(moveCover).mockImplementation((id, position) => {
    saved = { ...first, id, position };
    return Promise.resolve(saved);
  });
  vi.mocked(removeCover).mockImplementation(() => {
    saved = null;
    return Promise.resolve();
  });
  vi.spyOn(toast, 'add').mockReturnValue('toast');
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(() => {
  root.unmount();
  document.body.replaceChildren();
  vi.resetAllMocks();
});

it('adds a cover without asking', async () => {
  show(null);
  await waitForButton('Add cover');
  choose(photo());
  await waitForButton('Change cover');
  expect(addCover).toHaveBeenCalledOnce();
  expect(question()).toBeUndefined();
  expect(findButton('Add cover')).toBeUndefined();
  await vi.waitFor(() => expect(shownPosition()).toBe('50% 50%'));
  expect(document.querySelector('img')?.srcset).toBe(
    `https://images.test/${saved?.id}/thumbnail.webp 1280w, https://images.test/${saved?.id}/image.webp 2400w`,
  );
});

it('asks before replacing, once the new photo is chosen', async () => {
  show(first);
  await waitForButton('Change cover');
  choose(photo());
  await vi.waitFor(() => expect(question()).toBe('Replace this cover?'));
  await click('Cancel');
  await vi.waitFor(() => expect(question()).toBeUndefined());
  expect(addCover).not.toHaveBeenCalled();
  choose(photo());
  await click('Replace cover');
  await vi.waitFor(() => expect(saved?.id).not.toBe('first'));
  await vi.waitFor(() =>
    expect(document.querySelector('img')?.src).toContain(saved?.id),
  );
});

it('keeps the cover when a file cannot be used, without asking', async () => {
  show(first);
  await waitForButton('Change cover');
  choose(photo('photo.heic', 'image/heic'));
  await waitForButton('Dismiss photo.heic');
  expect(question()).toBeUndefined();
  expect(addCover).not.toHaveBeenCalled();
  // Choosing another is instead of that one.
  choose(photo());
  await click('Replace cover');
  await vi.waitFor(() => expect(addCover).toHaveBeenCalledOnce());
  expect(findButton('Dismiss photo.heic')).toBeUndefined();
});

it('tries a failed upload again with the same ID', async () => {
  vi.mocked(addCover).mockRejectedValueOnce(new Error('Broken'));
  show(null);
  await waitForButton('Add cover');
  choose(photo());
  await click('Retry photo.jpg');
  await waitForButton('Change cover');
  const ids = vi.mocked(addCover).mock.calls.map(([, , id]) => id);
  expect(ids).toEqual([saved?.id, saved?.id]);
});

it('asks before removing', async () => {
  show(first);
  await click('Remove cover');
  await vi.waitFor(() => expect(question()).toBe('Remove this cover?'));
  await click('Cancel');
  await vi.waitFor(() => expect(question()).toBeUndefined());
  expect(removeCover).not.toHaveBeenCalled();
  await click('Remove cover');
  await vi.waitFor(() => expect(question()).toBe('Remove this cover?'));
  const confirm = [
    ...document.querySelectorAll<HTMLButtonElement>(
      '[role=alertdialog] button',
    ),
  ].at(-1);
  confirm?.click();
  await waitForButton('Add cover');
  expect(vi.mocked(removeCover).mock.calls[0]?.[0]).toBe('first');
});

it('moves with the keyboard, and saves only what was changed', async () => {
  // React only says there that two elements share a key.
  const logged = vi.spyOn(console, 'error');
  show(first);
  await waitForButton('Reposition');
  logged.mockClear();
  await click('Reposition');
  expect(document.activeElement).toBe(await slider());
  await press('ArrowDown', 'ArrowDown', 'ArrowUp');
  await vi.waitFor(() => expect(shownPosition()).toBe('50% 55%'));
  await press('Escape');
  await vi.waitFor(() => expect(shownPosition()).toBe('50% 50%'));
  expect(document.activeElement).toBe(findButton('Reposition'));

  await click('Reposition');
  await click('Save position');
  expect(moveCover).not.toHaveBeenCalled();

  await click('Reposition');
  await press('End');
  await vi.waitFor(() => expect(shownPosition()).toBe('50% 100%'));
  await press('Enter');
  await vi.waitFor(() => expect(moveCover).toHaveBeenCalledWith('first', 100));
  // Without going back to the old position while it is being saved.
  expect(shownPosition()).toBe('50% 100%');
  expect(logged.mock.calls.filter(([text]) => /same key/.test(text))).toEqual(
    [],
  );
});

it('returns to the saved position when it cannot be changed', async () => {
  vi.mocked(moveCover).mockRejectedValue(new Error('Broken'));
  show(first);
  await click('Reposition');
  await press('Home', 'Enter');
  await vi.waitFor(() => expect(toast.add).toHaveBeenCalledOnce());
  await vi.waitFor(() => expect(shownPosition()).toBe('50% 50%'));
});
