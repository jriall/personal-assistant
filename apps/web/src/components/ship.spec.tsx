// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Ship } from './ship';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

let root: Root;

beforeEach(() => {
  // A Wednesday, just before midnight.
  vi.useFakeTimers({ now: new Date(2026, 11, 30, 23, 59) });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.useRealTimers();
});

it('plays the next ship when the day changes while the page is open', async () => {
  await act(async () => root.render(<Ship />));
  const before = document.querySelector('video');
  expect(before?.poster).toContain('endeavour');

  await act(() => vi.advanceTimersByTimeAsync(2 * 60_000));
  const after = document.querySelector('video');
  expect(after?.poster).toContain('cutty-sark');
  // The same element would go on playing the old video.
  expect(after).not.toBe(before);
});
