/** Long enough for the live API to start after being idle. */
const TIMEOUT = 20_000;

/**
 * Gives up when there is no reply, which Android may otherwise never do. This
 * waits for the whole reply, because the connection can also be lost halfway.
 */
export async function fetchWithTimeout(request: Request, timeout = TIMEOUT) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(request, { signal: controller.signal });
    await response.clone().arrayBuffer();
    return response;
  } finally {
    clearTimeout(timer);
  }
}
