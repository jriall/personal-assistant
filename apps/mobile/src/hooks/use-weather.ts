import { WEATHER_LIFETIME } from '@personal-assistant/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNetworkState } from 'expo-network';
import { useSyncExternalStore } from 'react';
import { getWeather } from '@/lib/api';
import { askForLocation, getLocationAccess, locate } from '@/lib/location';

const accessKey = ['location-access'];

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  return () => clearInterval(timer);
}

/**
 * The weather where the phone is. Loads by itself only once Android allows the
 * location, and is never saved on the phone, because `saved-lists.ts` lists what
 * is.
 */
export function useWeather() {
  const queryClient = useQueryClient();
  // Unknown for a moment at first.
  const isOffline = useNetworkState().isConnected === false;
  const { data: access } = useQuery({
    queryKey: accessKey,
    // Checked again on returning to the app, because it is in Android's settings.
    queryFn: getLocationAccess,
  });
  const query = useQuery({
    // Never put the location in here, where it would be kept.
    queryKey: ['weather'],
    queryFn: async () => getWeather(await locate()),
    enabled: access === 'allowed' && !isOffline,
    retry: false,
    staleTime: WEATHER_LIFETIME,
    refetchInterval: WEATHER_LIFETIME,
  });
  const { data, dataUpdatedAt, isFetching } = query;
  // Without a connection, nothing replaces what is old.
  const isRecent = useSyncExternalStore(
    subscribe,
    () => Date.now() - dataUpdatedAt < WEATHER_LIFETIME,
  );
  return {
    access,
    isOffline,
    weather: isRecent || isFetching ? data : undefined,
    error: query.error,
    isFetching,
    /** Asks for the location. The weather then loads if it is allowed. */
    ask: async () =>
      queryClient.setQueryData(accessKey, await askForLocation()),
    retry: () => void query.refetch(),
  };
}
