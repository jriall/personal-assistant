import { createApiClient } from '@personal-assistant/api-client';
import { ConnectionError, toRequestError } from '@personal-assistant/shared';
import { queryOptions } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { getApiUrl } from './api-url';
import { requestIdToken } from './google-sign-in';
import { endSession, getSessionToken, startSession } from './session';

const client = createApiClient({
  baseUrl: getApiUrl(
    process.env.EXPO_PUBLIC_API_URL,
    Constants.expoConfig?.hostUri,
  ),
});

client.use({
  onRequest({ request }) {
    const token = getSessionToken();
    if (token) request.headers.set('Authorization', `Bearer ${token}`);
  },
  onResponse({ request, response }) {
    const token = getSessionToken();
    // A late reply about an earlier session must not end the current one.
    if (
      response.status === 401 &&
      token &&
      request.headers.get('Authorization') === `Bearer ${token}`
    ) {
      endSession();
    }
  },
  onError: () => new ConnectionError(),
});

/** Lets the user choose a Google account, then starts a session with it. */
export async function signIn() {
  const idToken = await requestIdToken();
  const { data, error, response } = await client.POST('/auth/google/id-token', {
    body: { idToken, deviceName: Constants.deviceName || 'Android phone' },
  });
  if (!data) throw toRequestError(response.status, error);
  startSession(data.token);
}

export async function signOut() {
  const { error, response } = await client.POST('/auth/sign-out');
  // 401 means that the session had already ended.
  if (!response.ok && response.status !== 401)
    throw toRequestError(response.status, error);
  endSession();
}

export const currentUserQuery = queryOptions({
  queryKey: ['current-user'],
  queryFn: async () => {
    const { data, error, response } = await client.GET('/auth/me');
    if (!data) throw toRequestError(response.status, error);
    return data;
  },
  retry: false,
});
