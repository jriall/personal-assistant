import {
  LocationRefusedError,
  LocationUnavailableError,
  roundLocation,
  WEATHER_LIFETIME,
} from '@personal-assistant/shared';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';

/** Whether the app may use the location, or may ask to. */
export type LocationAccess = 'allowed' | 'askable' | 'refused';

const REFUSED_KEY = 'location-refused';
const TIMEOUT = 10_000;

/**
 * Android gives the same answer after a no as it does after "Only this time" has
 * run out, so a no is remembered here. Otherwise the app would either ask again
 * after a no, or never offer the weather again after "Only this time".
 */
function wasRefused() {
  try {
    return SecureStore.getItem(REFUSED_KEY) !== null;
  } catch {
    // Android could not decrypt it. At worst the button returns.
    return false;
  }
}

/** Never asks the user. */
export async function getLocationAccess(): Promise<LocationAccess> {
  const { granted, canAskAgain } =
    await Location.getForegroundPermissionsAsync();
  if (granted) return 'allowed';
  return canAskAgain && !wasRefused() ? 'askable' : 'refused';
}

/** Asks the user. Only do this once they have asked for the weather. */
export async function askForLocation(): Promise<LocationAccess> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (granted) return 'allowed';
  try {
    SecureStore.setItem(REFUSED_KEY, 'true');
  } catch {
    // At worst the button returns.
  }
  return 'refused';
}

const findPosition = async () =>
  (await Location.getLastKnownPositionAsync({ maxAge: WEATHER_LIFETIME })) ??
  (await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Low,
    // Otherwise Android can ask to turn on more exact locations.
    mayShowUserSettingsDialog: false,
  }));

/** Roughly where the phone is. Never save or log this. */
export async function locate() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Too slow')), TIMEOUT);
  });
  try {
    const { coords } = await Promise.race([findPosition(), timeout]);
    return roundLocation(coords);
  } catch {
    const { granted } = await Location.getForegroundPermissionsAsync();
    throw granted ? new LocationUnavailableError() : new LocationRefusedError();
  } finally {
    clearTimeout(timer);
  }
}
