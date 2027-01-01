/**
 * Where to load an image that is saved on the phone under `cacheKey`, so that it
 * can be shown when its link has expired or there is no connection.
 */
export const toSavedSource = (
  id: string,
  cacheKey: string,
  link: string | undefined,
  apiUrl: string,
) => ({
  // Without a link, only the saved copy can be found: no such site can exist.
  ...(link
    ? toStorageSource(link, apiUrl)
    : { uri: `https://saved.invalid/${id}` }),
  cacheKey,
});

/**
 * Where to load an image or attachment from. In development, links are to
 * `localhost`, which on a phone is the phone itself. The storage is on the same
 * computer as the API, but only answers to the name in the link.
 */
export function toStorageSource(
  link: string,
  apiUrl: string,
): { uri: string; headers?: Record<string, string> } {
  const { hostname, host } = new URL(link);
  if (hostname !== 'localhost') return { uri: link };
  return {
    uri: link.replace('localhost', new URL(apiUrl).hostname),
    headers: { Host: host },
  };
}
