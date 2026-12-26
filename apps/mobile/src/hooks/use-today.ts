import { today } from '@personal-assistant/shared';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}

/**
 * Today's date, checked again on returning to the app, which can stay open for
 * days.
 */
export const useToday = () => useSyncExternalStore(subscribe, today);
