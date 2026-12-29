import {
  errorMessage,
  failureMessage,
  type Change,
} from '@personal-assistant/shared';
import { useSyncExternalStore } from 'react';
import type { ItemChange, Notice } from './item-changes';

/** Why something failed, or what can be done after a change. */
export type Toast =
  { title: string; reason: string } | { undo?: ItemChange; notice?: Notice };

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

/** Adds to what a change showed, unless something else has happened since. */
export function addNotice(shown: Toast | null, notice: Notice) {
  if (toast === shown) setToast({ ...shown, notice });
}

export const hideToast = () => setToast(null);

export const useToast = () => useSyncExternalStore(subscribe, () => toast);
