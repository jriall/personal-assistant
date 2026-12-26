import {
  errorMessage,
  failureMessage,
  successMessage,
  type Change,
} from '@personal-assistant/shared';
import { toast } from '@/components/ui/toast';

export const notifySuccess = (change: Change) =>
  toast.add({ type: 'success', title: successMessage(change) });

export const notifyFailure = (change: Change, error: Error) =>
  toast.add({
    type: 'error',
    title: failureMessage(change),
    description: errorMessage(error),
    priority: 'high',
    timeout: 10_000,
  });
