// @vitest-environment jsdom
import type { Calendar } from '@personal-assistant/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getCalendar } from '@/lib/api';
import { CalendarToday } from './calendar-today';

vi.mock('@/lib/api');
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

let root: Root;

const dentist = {
  id: '1',
  title: 'Dentist',
  location: 'High Street',
  isOwn: true,
  startsAt: new Date(2026, 11, 30, 9, 30).toISOString(),
  endsAt: new Date(2026, 11, 30, 10).toISOString(),
  startsOn: null,
  endsOn: null,
};
const text = () => document.body.textContent;
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time));

async function show(calendar: Calendar) {
  vi.mocked(getCalendar).mockResolvedValue(calendar);
  await act(async () =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <CalendarToday />
      </QueryClientProvider>,
    ),
  );
  await wait(10);
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 30, 9) });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.useRealTimers();
});

it('lists an event until it is over', async () => {
  await show({ status: 'on', events: [dentist] });
  expect(text()).toBe('CalendarYours: 09:30DentistHigh Street');
  await wait(59 * 60_000);
  expect(text()).toContain('Dentist');
  await wait(60_000);
  expect(text()).toBe('');
});

it('says which events are only shared with the user', async () => {
  await show({ status: 'on', events: [{ ...dentist, isOwn: false }] });
  expect(text()).toContain('Shared: 09:30Dentist');
});

it('shows nothing when no calendar has been set up', async () => {
  await show({ status: 'off', events: [] });
  expect(text()).toBe('');
});

it('says when Google fails, and can try again', async () => {
  await show({ status: 'unavailable', events: [] });
  expect(text()).toContain('Could not load your calendar');
  vi.mocked(getCalendar).mockResolvedValue({ status: 'on', events: [dentist] });
  await act(async () => document.querySelector('button')?.click());
  await wait(10);
  expect(text()).toContain('Dentist');
});
