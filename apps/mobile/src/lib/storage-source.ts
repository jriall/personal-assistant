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
