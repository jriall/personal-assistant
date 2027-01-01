import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react-native';
import { useSegments } from 'expo-router';
import * as Updates from 'expo-updates';
import { AppState, type AppStateStatus } from 'react-native';
import { hasUnsavedText } from '@/hooks/use-item-text';
import { ApplyUpdates } from './apply-updates';

jest.mock('expo-router', () => ({ useSegments: jest.fn() }));
jest.mock('@/hooks/use-item-text', () => ({ hasUnsavedText: jest.fn() }));
jest.mock('@/lib/error-reports', () => ({ reportError: jest.fn() }));
jest.mock('expo-updates', () => ({
  isEnabled: true,
  useUpdates: jest.fn(),
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
}));

const updates = jest.mocked(Updates);
const MINUTE = 60_000;

let client: QueryClient;
let setState: (state: AppStateStatus) => void;

const setPending = (isUpdatePending: boolean) =>
  updates.useUpdates.mockReturnValue({
    isUpdatePending,
  } as Updates.UseUpdatesReturnType);
const setSegments = (...segments: string[]) =>
  jest.mocked(useSegments).mockReturnValue(segments as never);

beforeEach(() => {
  jest.useFakeTimers();
  client = new QueryClient();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    setState = listener as typeof setState;
    return { remove: jest.fn() } as never;
  });
  setSegments('(tabs)', 'tasks');
  setPending(true);
  jest.mocked(hasUnsavedText).mockReturnValue(false);
  updates.checkForUpdateAsync
    .mockReset()
    .mockResolvedValue({ isAvailable: true } as Updates.UpdateCheckResult);
  updates.fetchUpdateAsync.mockReset();
  updates.reloadAsync.mockReset().mockResolvedValue();
});

afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const open = () =>
  render(
    <QueryClientProvider client={client}>
      <ApplyUpdates />
    </QueryClientProvider>,
  );

const leaveFor = (time: number) =>
  act(async () => {
    setState('background');
    jest.setSystemTime(Date.now() + time);
    setState('active');
  });

it('changes to a downloaded update on returning', async () => {
  await open();
  expect(updates.reloadAsync).not.toHaveBeenCalled();
  await leaveFor(2 * MINUTE);
  expect(updates.reloadAsync).toHaveBeenCalledTimes(1);
});

it('does not change when returning soon', async () => {
  await open();
  await leaveFor(MINUTE / 2);
  expect(updates.reloadAsync).not.toHaveBeenCalled();
});

it('does not change while a page or form is open', async () => {
  setSegments('tasks', 'new');
  await open();
  await leaveFor(60 * MINUTE);
  expect(updates.reloadAsync).not.toHaveBeenCalled();
});

it('does not change while text is not saved', async () => {
  jest.mocked(hasUnsavedText).mockReturnValue(true);
  await open();
  await leaveFor(60 * MINUTE);
  expect(updates.reloadAsync).not.toHaveBeenCalled();
});

it('does not change while something is being saved or uploaded', async () => {
  await open();
  const mutation = client
    .getMutationCache()
    .build(client, { mutationFn: () => new Promise(() => undefined) });
  void mutation.execute(undefined);
  await leaveFor(60 * MINUTE);
  expect(updates.reloadAsync).not.toHaveBeenCalled();
});

it('downloads an update without changing to it', async () => {
  setPending(false);
  await open();
  await leaveFor(2 * MINUTE);
  expect(updates.fetchUpdateAsync).toHaveBeenCalledTimes(1);
  expect(updates.reloadAsync).not.toHaveBeenCalled();
});

it('does not check again within a few minutes', async () => {
  setPending(false);
  await open();
  await leaveFor(2 * MINUTE);
  await leaveFor(2 * MINUTE);
  expect(updates.checkForUpdateAsync).toHaveBeenCalledTimes(1);
  await leaveFor(5 * MINUTE);
  expect(updates.checkForUpdateAsync).toHaveBeenCalledTimes(2);
});

it('tries again later after a check without a connection', async () => {
  setPending(false);
  updates.checkForUpdateAsync.mockRejectedValueOnce(new Error('offline'));
  await open();
  await leaveFor(2 * MINUTE);
  expect(updates.fetchUpdateAsync).not.toHaveBeenCalled();
  await leaveFor(5 * MINUTE);
  expect(updates.fetchUpdateAsync).toHaveBeenCalledTimes(1);
});
