// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ColumnChart } from './column-chart';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

let root: Root;

const chosen = () => document.querySelector('[aria-live]')?.textContent;

beforeEach(async () => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  const columns = ['1', '2', '3'].map((key) => ({
    key,
    height: 0.5,
    isStrong: true,
    value: key,
    label: '',
  }));
  await act(async () =>
    root.render(
      <ColumnChart title="Chart" columns={columns} first="" last="" />,
    ),
  );
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

/** Points at the first column and then leaves, as a lifted finger also does. */
async function pointAndLeave(pointerType: string) {
  const column = document.querySelector('[role=group] > span');
  const send = (type: string) =>
    act(async () => {
      column?.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerType,
          relatedTarget: document.body,
        }),
      );
    });
  await send('pointerdown');
  expect(chosen()).toBe('1');
  await send('pointerout');
}

it('keeps what was tapped after the finger is lifted', async () => {
  await pointAndLeave('touch');
  expect(chosen()).toBe('1');
});

it('returns to the last column when a mouse leaves', async () => {
  await pointAndLeave('mouse');
  expect(chosen()).toBe('3');
});
