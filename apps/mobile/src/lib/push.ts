import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import type { Href } from 'expo-router';
import { useEffect } from 'react';
import {
  removePushAddress,
  savePushAddress,
  sendPushTest as askForTest,
} from '@/lib/api';

// The only file that imports `expo-notifications`. A push address is private, so
// never log it or keep a copy on the phone.

/**
 * Only a build that has Firebase's settings file can have an address, which the
 * development app never does.
 */
export const isPushAvailable = () =>
  Constants.expoConfig?.extra?.hasPush === true;

/** Kept after signing out, so that signing in again turns them back on. */
const KEY = 'push-on';

function isOn() {
  try {
    return SecureStore.getItem(KEY) !== null;
  } catch {
    // Android could not decrypt it. They can be turned on again.
    return false;
  }
}

/** Whether they are on for this phone, and whether Android allows them. */
export async function getPushState() {
  const { granted } = await Notifications.getPermissionsAsync();
  return { isOn: isOn(), isAllowed: granted };
}

/**
 * The kinds of notification that Android's settings can turn off, with the names
 * that the API uses. Both exist from the start, so that they can be chosen before
 * the first birthday. Android ignores later changes to anything but their names.
 */
async function createChannels() {
  const settings = {
    importance: Notifications.AndroidImportance.DEFAULT,
    enableVibrate: true,
  };
  await Notifications.setNotificationChannelAsync('habits', {
    name: 'Habit reminders',
    ...settings,
  });
  await Notifications.setNotificationChannelAsync('birthdays', {
    name: 'Birthdays',
    ...settings,
  });
}

/** Gives the API this phone's address, which can change at any time. */
async function sendAddress() {
  const { data } = await Notifications.getDevicePushTokenAsync();
  await savePushAddress(String(data));
}

/** Returns false if the user does not allow them. */
export async function turnOnPush(): Promise<boolean> {
  // Android does not ask until there is one.
  await createChannels();
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  await sendAddress();
  SecureStore.setItem(KEY, 'true');
  return true;
}

export async function turnOffPush() {
  await removePushAddress();
  await SecureStore.deleteItemAsync(KEY);
}

/** Sends the address first, in case the API has forgotten it. */
export async function sendPushTest() {
  await sendAddress();
  return askForTest();
}

/** Sends the address each time the app starts or it changes, while they are on. */
export function useKeepPushAddress(isSignedIn: boolean) {
  useEffect(() => {
    if (!isSignedIn || !isPushAvailable()) return;
    // The next start is the retry. The API normally has the address already.
    const ignore = () => undefined;
    if (isOn()) sendAddress().catch(ignore);
    const subscription = Notifications.addPushTokenListener(({ data }) => {
      if (isOn()) savePushAddress(String(data)).catch(ignore);
    });
    return () => subscription.remove();
  }, [isSignedIn]);
}

/** Removes what is shown, because the app itself has the same to say. */
export const clearShownNotifications = () => {
  Notifications.dismissAllNotificationsAsync().catch(() => undefined);
};

/** What the API can ask a tap to open. */
const SCREENS = new Map<unknown, Href>([
  ['home', '/'],
  ['habits', '/habits'],
]);

/**
 * Calls `open` with where to go once a notification has been tapped, even if that
 * is what started the app. A tap waits until the user is signed in.
 */
export function usePushTap(isSignedIn: boolean, open: (screen: Href) => void) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!isSignedIn || !response) return;
    // Otherwise it would open again the next time that the app starts.
    Notifications.clearLastNotificationResponse();
    const { data } = response.notification.request.content;
    // The API can be newer than the app.
    open(SCREENS.get(data?.screen) ?? '/');
  }, [isSignedIn, response, open]);
}
