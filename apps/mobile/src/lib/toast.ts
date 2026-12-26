import {
  errorMessage,
  failureMessage,
  type Change,
} from '@personal-assistant/shared';
import { useSyncExternalStore } from 'react';
import type { TaskChange } from './task-changes';

export type Toast = {
  title: string;
  /** Why something failed. Makes the toast an error. */
  reason?: string;
  undo?: TaskChange;
};

// Only the latest is shown.
let toast: Toast | null = null;
const listeners = new Set<() => void>();

function setToast(value: Toast | null) {
  toast = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const showToast = (value: Toast) => setToast(value);

/** Says what could not be done, and why. */
export const showFailure = (change: Change, error: Error) =>
  showToast({ title: failureMessage(change), reason: errorMessage(error) });

export const hideToast = () => setToast(null);

export const useToast = () => useSyncExternalStore(subscribe, () => toast);
