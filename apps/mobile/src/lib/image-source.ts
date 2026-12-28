import type { ImageSource } from 'expo-image';

/**
 * Where to load an image from. In development, links are to `localhost`, which
 * on a phone is the phone itself. The storage is on the same computer as the
 * API, but only answers to the name in the link.
 */
export function toImageSource(link: string, apiUrl: string): ImageSource {
  const { hostname, host } = new URL(link);
  if (hostname !== 'localhost') return { uri: link };
  return {
    uri: link.replace('localhost', new URL(apiUrl).hostname),
    headers: { Host: host },
  };
}
