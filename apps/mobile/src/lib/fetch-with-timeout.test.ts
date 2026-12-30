import { fetchWithTimeout } from './fetch-with-timeout';

const request = new Request('http://api.test');

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it.each([
  { timeout: undefined, wait: 20_000 },
  { timeout: 30_000, wait: 30_000 },
])('gives up after $wait ms without a reply', async ({ timeout, wait }) => {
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
  const reply = expect(fetchWithTimeout(request, timeout)).rejects.toThrow(
    'Aborted',
  );
  await jest.advanceTimersByTimeAsync(wait - 1);
  expect(jest.getTimerCount()).toBe(1);
  await jest.advanceTimersByTimeAsync(1);
  await reply;
});

it('gives up when the reply stops halfway', async () => {
  jest.useFakeTimers();
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) => {
    const body = new ReadableStream({
      start: (controller) =>
        init?.signal?.addEventListener('abort', () =>
          controller.error(new Error('Aborted')),
        ),
    });
    return new Response(body);
  });
  const reply = expect(fetchWithTimeout(request)).rejects.toThrow('Aborted');
  await jest.advanceTimersByTimeAsync(20_000);
  await reply;
});

it('returns the reply, and stops waiting', async () => {
  jest.useFakeTimers();
  const response = new Response('text');
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(response);
  const received = await fetchWithTimeout(request);
  expect(received).toBe(response);
  expect(await received.text()).toBe('text');
  expect(jest.getTimerCount()).toBe(0);
});
