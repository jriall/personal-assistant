import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { useLoadAhead } from './use-load-ahead';

jest.mock('@/lib/api-url', () => ({ getApiUrl: () => 'http://api.test' }));
jest.mock('@/lib/google-sign-in', () => ({ requestIdToken: jest.fn() }));
jest.mock('expo-file-system', () => ({ File: class {}, Paths: {} }));

afterEach(() => jest.useRealTimers());

it.each([
  ['tasks', true],
  // Dismissing one changes nothing in the lists.
  ['notifications', false],
])(
  'after a change to %s, loads the lists again: %s',
  async (name, expected) => {
    jest.useFakeTimers();
    const client = new QueryClient({
      defaultOptions: { queries: { gcTime: Infinity } },
    });
    client.setQueryData([name], []);
    const prefetch = jest.spyOn(client, 'prefetchQuery').mockResolvedValue();
    await renderHook(() => useLoadAhead(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    prefetch.mockClear();
    await act(async () => {
      await client.invalidateQueries({ queryKey: [name] });
      jest.advanceTimersByTime(5000);
    });
    expect(prefetch.mock.calls.length > 0).toBe(expected);
  },
);
