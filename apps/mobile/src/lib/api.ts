import { createApiClient } from '@personal-assistant/api-client';
import Constants from 'expo-constants';
import { getApiUrl } from './api-url';

const client = createApiClient({
  baseUrl: getApiUrl(
    process.env.EXPO_PUBLIC_API_URL,
    Constants.expoConfig?.hostUri,
  ),
});

/** Throws unless the API is running and can reach its database. */
export async function checkHealth() {
  const { data, response } = await client.GET('/health/ready');
  if (!data) throw new Error(`Health check failed: ${response.status}`);
  return data;
}
