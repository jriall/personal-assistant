/**
 * Where the API is. The everyday app is built with its address. The development
 * app finds the local API on the computer it loads its code from, because that
 * computer's address can change.
 */
export function getApiUrl(
  configured: string | undefined,
  devServer: string | undefined,
): string {
  if (configured) {
    if (new URL(configured).protocol !== 'https:') {
      throw new Error('EXPO_PUBLIC_API_URL must use https');
    }
    return configured;
  }
  const host = devServer?.split(':')[0];
  if (!host) throw new Error('EXPO_PUBLIC_API_URL is not set');
  return `http://${host}:3001`;
}
