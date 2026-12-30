// @vitest-environment jsdom
import type { Weather as Forecast } from '@personal-assistant/api-client';
import { RequestError } from '@personal-assistant/shared';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getWeather } from '@/lib/api';
import { Weather } from './weather';

vi.mock('@/lib/api');

const HALF_HOUR = 30 * 60 * 1000;
const RAIN_LATER: Forecast = {
  temperature: 9,
  condition: 'cloudy',
  isDay: true,
  change: { hour: 16, condition: 'rain' },
};
const LINE = '9° and dry, with rain from 4 pm';

/** What the browser says about the location, which can change. */
let permission: EventTarget & { state: PermissionState };
/** Answers when the browser is asked for the location. */
let locate: (found: PositionCallback, failed: PositionErrorCallback) => void;
const getCurrentPosition = vi.fn(
  (found: PositionCallback, failed?: PositionErrorCallback | null) =>
    locate(found, failed ?? (() => undefined)),
);
let root: Root;

function decide(state: PermissionState) {
  permission.state = state;
  permission.dispatchEvent(new Event('change'));
}
const inParis = (found: PositionCallback) =>
  found({
    coords: { latitude: 48.8567, longitude: 2.3508, accuracy: 5 },
  } as GeolocationPosition);
const fail =
  (code: number): typeof locate =>
  (_found, failed) =>
    failed({ code, PERMISSION_DENIED: 1 } as GeolocationPositionError);

const text = () => document.body.textContent;
const button = (label: string) =>
  [...document.querySelectorAll('button')].find(
    (element) => element.textContent === label,
  );
const shows = (expected: string) =>
  vi.waitFor(() => expect(text()).toContain(expected));
/** Long enough for anything that is going to happen to have happened. */
const settle = () => vi.advanceTimersByTimeAsync(50);
const returnToTab = () => {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
};

function show(state: PermissionState) {
  permission = Object.assign(new EventTarget(), { state });
  vi.stubGlobal(
    'navigator',
    Object.assign(Object.create(navigator) as object, {
      permissions: { query: () => Promise.resolve(permission) },
      geolocation: { getCurrentPosition },
    }),
  );
  root.render(
    <QueryClientProvider client={new QueryClient()}>
      <Weather />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  locate = inParis;
  getCurrentPosition.mockClear();
  vi.mocked(getWeather).mockReset().mockResolvedValue(RAIN_LATER);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(() => {
  root.unmount();
  focusManager.setFocused(undefined);
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('does not ask for the location until the user asks for the weather', async () => {
  show('prompt');
  await shows('Show weather');
  returnToTab();
  await settle();
  expect(getCurrentPosition).not.toHaveBeenCalled();

  button('Show weather')?.click();
  await shows(LINE);
  expect(button('Show weather')).toBeUndefined();
  expect(document.querySelector('a')?.href).toBe('https://open-meteo.com/');
});

it('sends only a rounded location', async () => {
  show('granted');
  await shows(LINE);
  expect(vi.mocked(getWeather).mock.calls).toEqual([
    [{ latitude: 48.9, longitude: 2.4 }],
  ]);
});

it('shows nothing once the location is refused', async () => {
  show('denied');
  await settle();
  expect(text()).toBe('');
  expect(getCurrentPosition).not.toHaveBeenCalled();
});

it('does not ask again after a no that the browser does not remember', async () => {
  locate = fail(1);
  show('prompt');
  await shows('Show weather');
  button('Show weather')?.click();
  await vi.waitFor(() => expect(text()).toBe(''));
  returnToTab();
  await settle();
  expect(text()).toBe('');
  expect(getCurrentPosition).toHaveBeenCalledTimes(1);
});

it('follows a change in the browser’s settings', async () => {
  show('denied');
  await settle();
  decide('granted');
  await shows(LINE);
  decide('denied');
  await vi.waitFor(() => expect(text()).toBe(''));
});

it('reuses the weather for half an hour', async () => {
  show('granted');
  await shows(LINE);
  await vi.advanceTimersByTimeAsync(HALF_HOUR - 60_000);
  returnToTab();
  await settle();
  expect(getWeather).toHaveBeenCalledTimes(1);

  vi.mocked(getWeather).mockResolvedValue({ ...RAIN_LATER, temperature: 7 });
  await vi.advanceTimersByTimeAsync(60_000);
  await shows('7° and dry');
  expect(getWeather).toHaveBeenCalledTimes(2);
});

it('offers to ask again when the browser allowed it only once', async () => {
  show('prompt');
  await shows('Show weather');
  button('Show weather')?.click();
  await shows(LINE);
  await vi.advanceTimersByTimeAsync(HALF_HOUR + 60_000);
  await shows('Show weather');
  expect(text()).not.toContain(LINE);
});

it('says when it cannot be loaded, and tries again', async () => {
  vi.mocked(getWeather).mockRejectedValueOnce(new RequestError('', 503));
  show('granted');
  await shows('Could not load the weather.');
  button('Try again')?.click();
  await shows(LINE);
});

it('says when the device cannot find where it is', async () => {
  locate = fail(2);
  show('granted');
  await shows('Could not find your location for the weather.');
  expect(getWeather).not.toHaveBeenCalled();
});
