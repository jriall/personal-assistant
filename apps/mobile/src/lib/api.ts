import { createApiClient, type ApiError } from '@personal-assistant/api-client';
import { queryOptions } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { getApiUrl } from './api-url';
import { messageFor, UserError } from './errors';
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
  onError: () =>
    new UserError(
      "Can't reach the API. Please check your connection and try again.",
    ),
});

function toError(response: Response, body: unknown) {
  const { message } = (body ?? {}) as Partial<ApiError>;
  // Server errors have nothing useful to show.
  return new UserError(
    (response.status < 500 && message) || messageFor(undefined),
  );
}

/** Lets the user choose a Google account, then starts a session with it. */
export async function signIn() {
  const idToken = await requestIdToken();
  const { data, error, response } = await client.POST('/auth/google/id-token', {
    body: { idToken, deviceName: Constants.deviceName || 'Android phone' },
  });
  if (!data) throw toError(response, error);
  startSession(data.token);
}

export async function signOut() {
  const { error, response } = await client.POST('/auth/sign-out');
  // 401 means that the session had already ended.
  if (!response.ok && response.status !== 401) throw toError(response, error);
  endSession();
}

export const currentUserQuery = queryOptions({
  queryKey: ['current-user'],
  queryFn: async () => {
    const { data, error, response } = await client.GET('/auth/me');
    if (!data) throw toError(response, error);
    return data;
  },
  retry: false,
});
