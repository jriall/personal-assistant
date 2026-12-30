import {
  LocationRefusedError,
  LocationUnavailableError,
  roundLocation,
  WEATHER_LIFETIME,
} from '@personal-assistant/shared';

const TIMEOUT = 10_000;

/**
 * Roughly where the device is. The browser asks the user first, unless they
 * have already answered. Never save or log this.
 */
export const locate = () =>
  new Promise<ReturnType<typeof roundLocation>>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(roundLocation(coords)),
      ({ code, PERMISSION_DENIED }) =>
        reject(
          code === PERMISSION_DENIED
            ? new LocationRefusedError()
            : new LocationUnavailableError(),
        ),
      {
        enableHighAccuracy: false,
        maximumAge: WEATHER_LIFETIME,
        timeout: TIMEOUT,
      },
    );
  });
