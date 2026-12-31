import { z } from 'zod';
import { TOKEN_URL } from '../tracing/google-traces.js';
import type { PushMessage } from './push-message.js';

// The only file that knows about Firebase Cloud Messaging (FCM), Google's push
// service for Android.

/** The narrowest permission that can send messages. */
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

/** Stops trying long before the API's own limit of 30 seconds. */
const TIMEOUT = 10_000;

/**
 * Why a message was not accepted. It is safe to log: it never has the phone's
 * address, which Google's own messages can repeat.
 */
export class FcmError extends Error {}

/** `unregistered` is an address that will never work again. */
export type FcmOutcome = 'accepted' | 'unregistered' | FcmError;

export interface FcmSettings {
  /** The Firebase project. Nothing can be sent without it. */
  projectId?: string;
  /** A stand-in for Google, which gives out tokens too. */
  endpoint?: string;
}

const Token = z.object({ access_token: z.string() });
const Failure = z.object({
  error: z.object({
    // Google's own code, such as UNREGISTERED. Its messages are never used.
    details: z.array(z.object({ errorCode: z.string().optional() })),
  }),
});

/** Says what happened to the message for each address. Never throws. */
export async function sendToFcm(
  { projectId, endpoint }: FcmSettings,
  addresses: string[],
  message: PushMessage,
): Promise<FcmOutcome[]> {
  const signal = AbortSignal.timeout(TIMEOUT);
  try {
    if (!projectId) throw new FcmError('FIREBASE_PROJECT_ID is not set');
    const token = await getToken(endpoint, signal);
    const url = `${endpoint || 'https://fcm.googleapis.com'}/v1/projects/${projectId}/messages:send`;
    return await Promise.all(
      addresses.map((address) =>
        sendToPhone(url, token, address, message, signal).catch(toFcmError),
      ),
    );
  } catch (error) {
    const failure = toFcmError(error);
    return addresses.map(() => failure);
  }
}

/** Anything else could repeat the address, so only its kind is kept. */
const toFcmError = (error: unknown) =>
  error instanceof FcmError
    ? error
    : new FcmError(
        `FCM could not be reached (${error instanceof Error ? error.name : 'unknown error'})`,
      );

/** A token for the API's own service account, so there is no key. */
async function getToken(endpoint: string | undefined, signal: AbortSignal) {
  const url = endpoint ? `${endpoint}/token` : TOKEN_URL;
  const response = await fetch(
    `${url}?${new URLSearchParams({ scopes: SCOPE })}`,
    { headers: { 'Metadata-Flavor': 'Google' }, cache: 'no-store', signal },
  );
  const { data } = Token.safeParse(await readJson(response));
  if (!response.ok || !data) {
    throw new FcmError(`The token service answered ${response.status}`);
  }
  return data.access_token;
}

async function sendToPhone(
  url: string,
  token: string,
  address: string,
  { title, category, screen, tag, expiresAt }: PushMessage,
  signal: AbortSignal,
): Promise<FcmOutcome> {
  const secondsLeft = Math.floor((expiresAt.getTime() - Date.now()) / 1000);
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        token: address,
        notification: { title },
        data: { screen },
        android: {
          // Lets it wake a sleeping phone.
          priority: 'HIGH',
          // Otherwise Google keeps trying for four weeks.
          ttl: `${Math.max(0, secondsLeft)}s`,
          notification: { channel_id: category, tag },
        },
      },
    }),
    cache: 'no-store',
    signal,
  });
  const body = await readJson(response);
  if (response.ok) return 'accepted';
  const { data } = Failure.safeParse(body);
  const code = data?.error.details.find(
    ({ errorCode }) => errorCode,
  )?.errorCode;
  if (code === 'UNREGISTERED') return 'unregistered';
  const reason = code && /^[A-Z_]+$/.test(code) ? ` ${code}` : '';
  return new FcmError(`FCM answered ${response.status}${reason}`);
}

const readJson = (response: Response): Promise<unknown> =>
  response.json().catch(() => undefined);
