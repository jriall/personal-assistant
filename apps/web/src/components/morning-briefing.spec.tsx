// @vitest-environment jsdom
import { RequestError } from '@personal-assistant/shared';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getMorningBriefing } from '@/lib/api';
import { MorningBriefing } from './morning-briefing';

vi.mock('@/lib/api');
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const TEXT = 'Return the library books today, before 12:00.';
let root: Root;

const shown = () => document.body.textContent;
const placeholder = () => document.querySelector('[role=status]');
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time));
const show = () =>
  act(async () =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <MorningBriefing />
      </QueryClientProvider>,
    ),
  );

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 30, 9) });
  vi.mocked(getMorningBriefing).mockReset().mockResolvedValue(TEXT);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  focusManager.setFocused(undefined);
  document.body.replaceChildren();
  vi.useRealTimers();
});

it('shows a placeholder until there is a text', async () => {
  let answer: (text: string | null) => void = () => undefined;
  vi.mocked(getMorningBriefing).mockReturnValue(
    new Promise((resolve) => (answer = resolve)),
  );
  await show();
  expect(placeholder()).not.toBeNull();
  answer(TEXT);
  await wait(10);
  expect(shown()).toBe(TEXT);
  expect(placeholder()).toBeNull();
});

it('leaves nothing behind when there is nothing to say', async () => {
  vi.mocked(getMorningBriefing).mockResolvedValue(null);
  await show();
  await wait(10);
  expect(placeholder()).toBeNull();
  expect(shown()).toBe('');
});

it('says nothing when it cannot be loaded, and asks only once', async () => {
  vi.mocked(getMorningBriefing).mockRejectedValue(new RequestError('', 503));
  await show();
  await wait(60_000);
  expect(placeholder()).toBeNull();
  expect(shown()).toBe('');
  expect(getMorningBriefing).toHaveBeenCalledTimes(1);
});

it('goes once the API has hidden it for the day', async () => {
  await show();
  await wait(10);
  expect(shown()).toBe(TEXT);
  vi.mocked(getMorningBriefing).mockResolvedValue(null);
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await wait(10);
  expect(shown()).toBe('');
});

it("does not show yesterday's while today's loads", async () => {
  await show();
  await wait(10);
  vi.mocked(getMorningBriefing).mockReturnValue(new Promise(() => {}));
  await wait(15 * 60 * 60 * 1000 + 60_000);
  expect(shown()).toBe('');
  expect(placeholder()).not.toBeNull();
});
