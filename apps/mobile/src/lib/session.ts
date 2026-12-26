import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

const KEY = 'session-token';

let token = readSavedToken();
const listeners = new Set<() => void>();

function readSavedToken() {
  try {
    return SecureStore.getItem(KEY);
  } catch {
    // Android could not decrypt it. Signing in again replaces it.
    return null;
  }
}

function setToken(value: string | null) {
  token = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getSessionToken = () => token;

export function startSession(newToken: string) {
  // Saved first, so that a failure does not look like a successful sign-in.
  SecureStore.setItem(KEY, newToken);
  setToken(newToken);
}

/** Forgets the token. The API must already have ended the session. */
export function endSession() {
  setToken(null);
  SecureStore.deleteItemAsync(KEY).catch(() => {
    // The API no longer accepts this token, so if it is still here when the app
    // next starts, the first request ends the session again.
  });
}

export const useIsSignedIn = () =>
  useSyncExternalStore(subscribe, () => token !== null);
