import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import * as SecureStore from 'expo-secure-store';
import Account from '@/app/account';
import RootLayout from '@/app/_layout';
import TabsLayout from '@/app/(tabs)/_layout';
import Tasks from '@/app/(tabs)/index';
import SignIn from '@/app/sign-in';
import { requestIdToken } from '@/lib/google-sign-in';
import { endSession, startSession } from '@/lib/session';

// The whole app, with only Google, the network and secure storage replaced.
jest.mock('@/lib/google-sign-in', () => ({ requestIdToken: jest.fn() }));
jest.mock('@/global.css', () => ({}));
jest.mock('@/lib/api-url', () => ({ getApiUrl: () => 'http://api.test' }));
jest.mock('expo-secure-store', () => ({
  getItem: jest.fn(() => null),
  setItem: jest.fn(),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));
// The API client keeps the `fetch` that exists when it loads.
jest.mock('@personal-assistant/api-client', () => {
  const actual = jest.requireActual<
    typeof import('@personal-assistant/api-client')
  >('@personal-assistant/api-client');
  return {
    createApiClient: (options: object) =>
      actual.createApiClient({
        ...options,
        fetch: (request) => mockApi(request),
      }),
  };
});

const mockApi = jest.fn<Promise<Response>, [Request]>();
const reply = (status: number, body?: object) =>
  new Response(body && JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': body ? '1' : '0',
    },
  });
const user = { id: '1', email: 'owner@example.com' };
const signInButton = () =>
  screen.findByRole('button', { name: 'Sign in with Google' });

const openApp = () =>
  renderRouter({
    _layout: RootLayout,
    '(tabs)/_layout': TabsLayout,
    '(tabs)/index': Tasks,
    account: Account,
    'sign-in': SignIn,
  });

afterEach(async () => {
  await act(() => endSession());
  mockApi.mockReset();
  jest.mocked(SecureStore.setItem).mockClear();
});

it('signs in with Google and sends the token with later requests', async () => {
  jest.mocked(requestIdToken).mockResolvedValue('id-token');
  mockApi.mockImplementation(async (request) =>
    request.url.endsWith('/auth/google/id-token')
      ? reply(201, { token: 'session' })
      : reply(200, user),
  );
  await openApp();
  await fireEvent.press(await signInButton());

  expect(await screen.findByText('Connected to the API.')).toBeOnTheScreen();
  const [exchange, me] = mockApi.mock.calls.map(([request]) => request);
  expect(await exchange?.json()).toEqual({
    idToken: 'id-token',
    deviceName: expect.any(String) as string,
  });
  expect(me?.headers.get('Authorization')).toBe('Bearer session');
  expect(SecureStore.setItem).toHaveBeenCalledWith('session-token', 'session');
});

it('explains why sign-in was refused, and allows another try', async () => {
  jest.mocked(requestIdToken).mockResolvedValue('id-token');
  mockApi.mockResolvedValue(
    reply(403, { message: 'This account is not allowed to sign in' }),
  );
  await openApp();
  await fireEvent.press(await signInButton());

  expect(
    await screen.findByText('This account is not allowed to sign in'),
  ).toBeOnTheScreen();
  expect(await signInButton()).toBeEnabled();
  expect(SecureStore.setItem).not.toHaveBeenCalled();
});

it('returns to sign-in when the session has ended', async () => {
  startSession('revoked');
  mockApi.mockResolvedValue(reply(401, { message: 'Not signed in' }));
  await openApp();
  expect(await signInButton()).toBeOnTheScreen();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('session-token');
});

it('stays signed in when the API cannot be reached', async () => {
  startSession('session');
  mockApi.mockRejectedValue(new TypeError('Network request failed'));
  await openApp();
  expect(await screen.findByText("Can't reach the API.")).toBeOnTheScreen();
});

it('ignores a late reply about an earlier session', async () => {
  startSession('old');
  let answer: (response: Response) => void = () => {};
  mockApi.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  await openApp();
  await waitFor(() => expect(mockApi).toHaveBeenCalled());

  await act(() => startSession('new'));
  await act(async () => answer(reply(401)));
  expect(await screen.findByText("Can't reach the API.")).toBeOnTheScreen();
});

it('signs out from the account screen', async () => {
  startSession('session');
  mockApi.mockResolvedValue(reply(200, user));
  await openApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Account' }));
  expect(await screen.findByText('owner@example.com')).toBeOnTheScreen();

  mockApi.mockRejectedValueOnce(new TypeError('Network request failed'));
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(
    await screen.findByText(/Can't reach the API\. Please/),
  ).toBeOnTheScreen();

  mockApi.mockResolvedValueOnce(reply(204));
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(await signInButton()).toBeOnTheScreen();
  expect(mockApi.mock.lastCall?.[0].url).toBe('http://api.test/auth/sign-out');
});
