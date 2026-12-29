import {
  errorMessage,
  failureMessage,
  successMessage,
  type Change,
} from '@personal-assistant/shared';
import { toast } from '@/components/ui/toast';

/** For a toast with something to read or choose. */
export const LONG_TIMEOUT = 10_000;

export const notifySuccess = (change: Change, undo?: () => void) =>
  toast.add({
    type: 'success',
    title: successMessage(change),
    ...(undo && { data: { undo }, timeout: LONG_TIMEOUT }),
  });

export const notifyFailure = (change: Change, error: Error) =>
  toast.add({
    type: 'error',
    title: failureMessage(change),
    description: errorMessage(error),
    priority: 'high',
    timeout: LONG_TIMEOUT,
  });
