import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';

/**
 * Confirms that something was finished. Follows the phone's own setting for
 * touch feedback. Not every phone can do it, which is no reason to report an
 * error.
 */
export const vibrate = () => {
  performAndroidHapticsAsync(AndroidHaptics.Confirm).catch(() => undefined);
};
