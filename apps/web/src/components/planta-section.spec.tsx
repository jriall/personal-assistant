// @vitest-environment jsdom
import type { PlantaConnection } from '@personal-assistant/api-client';
import { RequestError } from '@personal-assistant/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { connectPlanta, getPlanta } from '@/lib/api';
import { PlantaSection } from './planta-section';
import { toast } from './ui/toast';

vi.mock('@/lib/api');

let status: PlantaConnection['status'];
let root: Root;

const shows = (text: string) =>
  vi.waitFor(() => expect(document.body.textContent).toContain(text));
const input = () => document.querySelector('input');

/** Types as React expects, which ignores a value that is only set. */
function enter(code: string) {
  const field = input();
  if (!field) throw new Error('There is no field');
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set?.call(field, code);
  act(() => {
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  act(() => document.querySelector('form')?.requestSubmit());
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  status = 'not_connected';
  vi.mocked(getPlanta).mockImplementation(() => Promise.resolve({ status }));
  vi.mocked(connectPlanta).mockImplementation(() => {
    status = 'connected';
    return Promise.resolve({ status });
  });
  vi.spyOn(toast, 'add').mockReturnValue('toast');
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const show = () =>
  act(() =>
    root.render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <PlantaSection />
      </QueryClientProvider>,
    ),
  );

it('connects with a code, and then has no form', async () => {
  show();
  await shows('This needs Planta Premium');
  enter(' ABC123 ');
  await shows('Connected.');
  expect(vi.mocked(connectPlanta).mock.calls[0]?.[0]).toBe('ABC123');
  expect(input()).toBeNull();
  await vi.waitFor(() =>
    expect(document.activeElement?.textContent).toBe('Planta'),
  );
});

it('keeps the code when it is refused, and says why', async () => {
  vi.mocked(connectPlanta).mockRejectedValue(
    new RequestError('Planta did not accept this code', 400),
  );
  show();
  await shows('This needs Planta Premium');
  enter('ABC123');
  await vi.waitFor(() =>
    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Couldn't connect Planta",
        description: 'Planta did not accept this code',
      }),
    ),
  );
  expect(input()?.value).toBe('ABC123');
});

it('sends nothing without a code', async () => {
  show();
  await shows('This needs Planta Premium');
  enter('  ');
  expect(connectPlanta).not.toHaveBeenCalled();
});

it('asks to connect again once Planta refuses the connection', async () => {
  status = 'rejected';
  show();
  await shows('no longer accepts');
  expect(input()).not.toBeNull();
});
