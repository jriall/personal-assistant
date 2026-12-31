import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';
import { ConnectionError } from '@personal-assistant/shared';
import { PushSetting } from '@/components/push-setting';
import { removePushAddress, savePushAddress, sendPushTest } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  savePushAddress: jest.fn(),
  removePushAddress: jest.fn(),
  sendPushTest: jest.fn(),
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} } },
}));
const mockStored = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItem: (key: string) => mockStored.get(key) ?? null,
  setItem: (key: string, value: string) => mockStored.set(key, value),
  deleteItemAsync: async (key: string) => mockStored.delete(key),
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getDevicePushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
}));
const android = jest.mocked(Notifications);
type Permission = Notifications.NotificationPermissionsStatus;

const allow = (granted: boolean) =>
  android.getPermissionsAsync.mockResolvedValue({ granted } as Permission);
/** What the user answers when Android asks. */
const answer = (granted: boolean) =>
  android.requestPermissionsAsync.mockImplementation(async () => {
    allow(granted);
    return { granted } as Permission;
  });
const press = async (name: string) =>
  fireEvent.press(await screen.findByRole('button', { name }));
const hasButton = (name: string) => screen.findByRole('button', { name });

let client: QueryClient;
const show = () =>
  render(
    <QueryClientProvider client={client}>
      <PushSetting />
    </QueryClientProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockStored.clear();
  if (Constants.expoConfig) Constants.expoConfig.extra = { hasPush: true };
  allow(false);
  answer(true);
  android.getDevicePushTokenAsync.mockResolvedValue({
    type: 'android',
    data: 'address-1',
  });
  jest.mocked(savePushAddress).mockReset();
  jest.mocked(removePushAddress).mockReset();
  jest.mocked(sendPushTest).mockReset().mockResolvedValue({ status: 'sent' });
  client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
});

afterEach(() => {
  client.clear();
  focusManager.setFocused(undefined);
});

it('is hidden in a build without Firebase', async () => {
  if (Constants.expoConfig) Constants.expoConfig.extra = { hasPush: false };
  await show();
  expect(screen.toJSON()).toBeNull();
});

it('asks Android and gives the API the address only once turned on', async () => {
  await show();
  await hasButton('Turn on notifications');
  expect(android.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(android.getDevicePushTokenAsync).not.toHaveBeenCalled();

  await press('Turn on notifications');
  await hasButton('Turn off notifications');
  expect(savePushAddress).toHaveBeenCalledWith('address-1');
  // Android only asks once there is a channel.
  expect(
    android.setNotificationChannelAsync.mock.calls.map(([id]) => id),
  ).toEqual(['habits', 'birthdays']);
  expect(
    android.setNotificationChannelAsync.mock.invocationCallOrder[1],
  ).toBeLessThan(
    android.requestPermissionsAsync.mock.invocationCallOrder[0] ?? 0,
  );
  // The address itself is not kept.
  expect([...mockStored.values()]).toEqual(['true']);
});

it('explains a refusal, and works once allowed in the settings', async () => {
  const openSettings = jest
    .spyOn(Linking, 'openSettings')
    .mockResolvedValue(undefined);
  answer(false);
  await show();
  await press('Turn on notifications');
  await screen.findByText(/^Android does not allow/);
  expect(savePushAddress).not.toHaveBeenCalled();
  await press('Open Android’s settings');
  expect(openSettings).toHaveBeenCalled();

  answer(true);
  allow(true);
  await act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await press('Turn on notifications');
  await hasButton('Send a test');
  expect(screen.queryByText(/^Android does not allow/)).toBeNull();
});

it('says when they were turned off in Android’s settings', async () => {
  mockStored.set('push-on', 'true');
  await show();
  await screen.findByText(/^Android does not allow/);
  expect(screen.queryByRole('button', { name: 'Send a test' })).toBeNull();
  await hasButton('Turn off notifications');
});

it('stays off if the API cannot be reached', async () => {
  jest.mocked(savePushAddress).mockRejectedValue(new ConnectionError());
  await show();
  await press('Turn on notifications');
  await screen.findByText(/Can't reach the server/);
  await hasButton('Turn on notifications');
  expect(mockStored.size).toBe(0);
});

it('stays on until the API has forgotten the address', async () => {
  mockStored.set('push-on', 'true');
  allow(true);
  jest.mocked(removePushAddress).mockRejectedValueOnce(new ConnectionError());
  await show();
  await press('Turn off notifications');
  await screen.findByText(/Can't reach the server/);
  await press('Turn off notifications');
  await hasButton('Turn on notifications');
  expect(mockStored.size).toBe(0);
});

it.each([
  ['sent', /^Sent\./],
  ['turned_off', /^Google did not accept/],
  ['failed', /^Google did not accept/],
  ['added_later', /^Google did not accept/],
])('says what became of a test that was %s', async (status, message) => {
  mockStored.set('push-on', 'true');
  allow(true);
  jest.mocked(sendPushTest).mockResolvedValue({ status } as never);
  await show();
  await press('Send a test');
  await screen.findByText(message);
  // In case the API had forgotten it.
  expect(savePushAddress).toHaveBeenCalledWith('address-1');
});
