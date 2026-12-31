import type { Calendar } from '@personal-assistant/api-client';
import { listEventsToday } from '@personal-assistant/shared';
import { useEffect, useState } from 'react';

const MINUTE = 60_000;

const currentMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/** The events that are on today and not yet over. */
export function useEventsToday(calendar: Calendar | undefined) {
  const [now, setNow] = useState(currentMinute);
  useEffect(() => {
    // Often enough for an event to go when it is over.
    const timer = setInterval(() => setNow(currentMinute()), 10_000);
    return () => clearInterval(timer);
  }, []);
  return listEventsToday(calendar?.events ?? [], new Date(now));
}
