import type { Weather as Forecast } from '@personal-assistant/api-client';
import { ConnectionError, RequestError } from '@personal-assistant/shared';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import * as Location from 'expo-location';
import { Linking } from 'react-native';
import { Weather } from '@/components/weather';
import { getWeather } from '@/lib/api';
import { showToast } from '@/lib/toast';

const HALF_HOUR = 30 * 60 * 1000;
const RAIN_LATER: Forecast = {
  temperature: 9,
  condition: 'cloudy',
  isDay: true,
  change: { hour: 16, condition: 'rain' },
};
const LINE = '9° and dry, with rain from 4 pm';
/** The centre of Paris. */
const PARIS = {
  coords: { latitude: 48.8567, longitude: 2.3508, speed: 1 },
} as Location.LocationObject;

jest.mock('@/lib/api', () => ({ getWeather: jest.fn() }));
jest.mock('@/lib/toast', () => ({ showToast: jest.fn() }));
let mockIsConnected = true;
jest.mock('expo-network', () => ({
  useNetworkState: () => ({ isConnected: mockIsConnected }),
}));
const mockStored = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItem: (key: string) => mockStored.get(key) ?? null,
  setItem: (key: string, value: string) => mockStored.set(key, value),
}));
jest.mock('expo-location', () => ({
  Accuracy: { Low: 2 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
const android = jest.mocked(Location);

/** What Android says about the location from now on. */
const decide = (granted: boolean, canAskAgain = true) =>
  android.getForegroundPermissionsAsync.mockResolvedValue({
    granted,
    canAskAgain,
  } as Location.LocationPermissionResponse);
/** What the user answers when Android asks. */
const answer = (granted: boolean) =>
  android.requestForegroundPermissionsAsync.mockImplementation(async () => {
    decide(granted);
    return { granted } as Location.LocationPermissionResponse;
  });

let client: QueryClient;
const wait = (time: number) => act(() => jest.advanceTimersByTimeAsync(time));
const returnToApp = () =>
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
const showWeather = () =>
  render(
    <QueryClientProvider client={client}>
      <Weather />
    </QueryClientProvider>,
  );
const press = async (name: string) =>
  fireEvent.press(await screen.findByRole('button', { name }));
const showsNothing = () => waitFor(() => expect(screen.toJSON()).toBeNull());

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockIsConnected = true;
  mockStored.clear();
  decide(false);
  android.getLastKnownPositionAsync.mockResolvedValue(PARIS);
  jest.mocked(getWeather).mockReset().mockResolvedValue(RAIN_LATER);
  client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
});

afterEach(() => {
  client.clear();
  focusManager.setFocused(undefined);
  jest.useRealTimers();
});

it('asks for the location only once the user asks for the weather', async () => {
  answer(true);
  await showWeather();
  await screen.findByRole('button', { name: 'Show weather' });
  await returnToApp();
  await wait(50);
  expect(android.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(android.getLastKnownPositionAsync).not.toHaveBeenCalled();

  await press('Show weather');
  expect(await screen.findByText(LINE)).toBeOnTheScreen();
  expect(jest.mocked(getWeather).mock.calls).toEqual([
    [{ latitude: 48.9, longitude: 2.4 }],
  ]);
});

it('credits Open-Meteo, and says if its page cannot be opened', async () => {
  decide(true);
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  await showWeather();
  const credit = await screen.findByRole('link', {
    name: 'Weather data by Open-Meteo.com',
  });
  await fireEvent.press(credit);
  expect(open).toHaveBeenCalledWith('https://open-meteo.com/');
  expect(showToast).not.toHaveBeenCalled();
  open.mockRejectedValue(new Error('No browser'));
  await fireEvent.press(credit);
  await waitFor(() => expect(showToast).toHaveBeenCalled());
});

it('shows nothing after a no, even when the app opens again', async () => {
  answer(false);
  await showWeather();
  await press('Show weather');
  await showsNothing();
  await screen.unmount();
  client.clear();
  await showWeather();
  await wait(50);
  expect(screen.toJSON()).toBeNull();
  expect(android.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);

  // Allowed in Android's settings instead.
  decide(true);
  await returnToApp();
  expect(await screen.findByText(LINE)).toBeOnTheScreen();
});

it('offers the weather again after “Only this time”', async () => {
  answer(true);
  await showWeather();
  await press('Show weather');
  await screen.findByText(LINE);
  decide(false);
  await returnToApp();
  await wait(HALF_HOUR + 60_000);
  expect(
    await screen.findByRole('button', { name: 'Show weather' }),
  ).toBeOnTheScreen();
  expect(screen.queryByText(LINE)).toBeNull();
});

it('shows nothing if Android will not ask', async () => {
  decide(false, false);
  await showWeather();
  await wait(50);
  expect(screen.toJSON()).toBeNull();
});

it('reuses the weather for half an hour', async () => {
  decide(true);
  await showWeather();
  await screen.findByText(LINE);
  await wait(HALF_HOUR - 60_000);
  await returnToApp();
  await wait(50);
  expect(getWeather).toHaveBeenCalledTimes(1);
  jest.mocked(getWeather).mockResolvedValue({ ...RAIN_LATER, temperature: 7 });
  await wait(60_000);
  expect(await screen.findByText(/^7° and dry/)).toBeOnTheScreen();
  expect(getWeather).toHaveBeenCalledTimes(2);
});

it('does not keep old weather once it cannot be replaced', async () => {
  decide(true);
  await showWeather();
  await screen.findByText(LINE);
  jest.mocked(getWeather).mockRejectedValue(new ConnectionError());
  await wait(HALF_HOUR + 60_000);
  await showsNothing();
});

it('shows nothing without a connection', async () => {
  mockIsConnected = false;
  await showWeather();
  await wait(50);
  expect(screen.toJSON()).toBeNull();
  decide(true);
  await returnToApp();
  await wait(50);
  expect(screen.toJSON()).toBeNull();
  expect(getWeather).not.toHaveBeenCalled();
});

it('says when it cannot be loaded, and tries again', async () => {
  decide(true);
  jest.mocked(getWeather).mockRejectedValueOnce(new RequestError('', 503));
  await showWeather();
  expect(
    await screen.findByText('Could not load the weather.'),
  ).toBeOnTheScreen();
  await press('Try again');
  expect(await screen.findByText(LINE)).toBeOnTheScreen();
});

it('finds the location if Android has no recent one', async () => {
  decide(true);
  android.getLastKnownPositionAsync.mockResolvedValue(null);
  android.getCurrentPositionAsync.mockResolvedValue(PARIS);
  await showWeather();
  expect(await screen.findByText(LINE)).toBeOnTheScreen();
});

it('stops waiting for a location that never comes', async () => {
  decide(true);
  android.getLastKnownPositionAsync.mockResolvedValue(null);
  android.getCurrentPositionAsync.mockReturnValue(new Promise(() => undefined));
  await showWeather();
  expect(await screen.findByLabelText('Loading the weather')).toBeOnTheScreen();
  await wait(10_000);
  expect(
    await screen.findByText('Could not find your location for the weather.'),
  ).toBeOnTheScreen();
  expect(getWeather).not.toHaveBeenCalled();
});
