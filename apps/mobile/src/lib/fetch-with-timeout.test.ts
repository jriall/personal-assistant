import { fetchWithTimeout } from './fetch-with-timeout';

const request = new Request('http://api.test');

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('gives up when there is no reply', async () => {
  jest.useFakeTimers();
  jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(
      (_, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('Aborted')),
          ),
        ),
    );
  const reply = expect(fetchWithTimeout(request)).rejects.toThrow('Aborted');
  await jest.advanceTimersByTimeAsync(20_000);
  await reply;
});

it('returns the reply, and stops waiting', async () => {
  jest.useFakeTimers();
  const response = new Response();
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(response);
  expect(await fetchWithTimeout(request)).toBe(response);
  expect(jest.getTimerCount()).toBe(0);
});
