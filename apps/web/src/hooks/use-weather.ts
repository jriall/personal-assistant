import { WEATHER_LIFETIME } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { getWeather } from '@/lib/api';
import { locate } from '@/lib/location';

/** Whether the browser lets the app use the location. Undefined until known. */
function useLocationPermission() {
  const [permission, setPermission] = useState<PermissionState>();
  useEffect(() => {
    let status: PermissionStatus | undefined;
    let isGone = false;
    const update = () => setPermission(status?.state);
    // Without either of these, the weather is left out.
    if (!('geolocation' in navigator) || !('permissions' in navigator)) return;
    navigator.permissions.query({ name: 'geolocation' }).then(
      (found) => {
        if (isGone) return;
        status = found;
        update();
        status.addEventListener('change', update);
      },
      () => undefined,
    );
    return () => {
      isGone = true;
      status?.removeEventListener('change', update);
    };
  }, []);
  return permission;
}

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  return () => clearInterval(timer);
}

/**
 * The weather where the device is. Loads by itself only once the browser allows
 * the location, so that it never asks the user before they ask for the weather.
 */
export function useWeather() {
  const permission = useLocationPermission();
  const query = useQuery({
    // Never put the location in here, where it would be kept.
    queryKey: ['weather'],
    queryFn: async () => getWeather(await locate()),
    enabled: permission === 'granted',
    retry: false,
    staleTime: WEATHER_LIFETIME,
    gcTime: WEATHER_LIFETIME,
    refetchInterval: WEATHER_LIFETIME,
  });
  const { data, dataUpdatedAt, isFetching } = query;
  // Some browsers only allow the location once, and then nothing loads it again.
  const isRecent = useSyncExternalStore(
    subscribe,
    () => Date.now() - dataUpdatedAt < WEATHER_LIFETIME,
    () => false,
  );
  return {
    permission,
    weather: isRecent || isFetching ? data : undefined,
    error: query.error,
    isFetching,
    /** Asks for the location if the browser has not allowed it yet. */
    load: () => void query.refetch(),
  };
}
