import { today } from '@personal-assistant/shared';
import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  return () => clearInterval(timer);
}

/** Today's date, checked every minute, because a page can stay open for days. */
export const useToday = () => useSyncExternalStore(subscribe, today, today);
