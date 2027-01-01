import { useQueryClient } from '@tanstack/react-query';
import { useSegments } from 'expo-router';
import {
  checkForUpdateAsync,
  fetchUpdateAsync,
  isEnabled,
  reloadAsync,
  useUpdates,
} from 'expo-updates';
import { useEffect, useEffectEvent, useRef } from 'react';
import { AppState } from 'react-native';
import { hasUnsavedText } from '@/hooks/use-item-text';
import { reportError } from '@/lib/error-reports';
import { colors } from '@/lib/theme';

/** Checking uses a request each time, and Expo may limit how many. */
const CHECK_INTERVAL = 5 * 60_000;

/** Returning sooner is often to carry on with something. */
const MINIMUM_AWAY = 60_000;

async function download() {
  try {
    const { isAvailable } = await checkForUpdateAsync();
    if (isAvailable) await fetchUpdateAsync();
  } catch {
    // Usually there is no connection. The next check tries again.
  }
}

/**
 * Downloads new code when returning to the app, and changes to it on a later
 * return, because Android can keep the app open for days. Expo only does both
 * when the app starts, and still does.
 */
export function ApplyUpdates() {
  const queryClient = useQueryClient();
  const { isUpdatePending } = useUpdates();
  const isOnTab = useSegments()[0] === '(tabs)';
  const leftAt = useRef<number>(undefined);
  const checkedAt = useRef(0);

  // Reloading loses whatever is only in memory. Everything that can be typed is
  // on a page above the tabs, and choosing a file or uploading is a mutation.
  const canReload = () =>
    isOnTab && queryClient.isMutating() === 0 && !hasUnsavedText();

  const onChange = useEffectEvent((state: string) => {
    const now = Date.now();
    if (state !== 'active') {
      leftAt.current ??= now;
      return;
    }
    const away = now - (leftAt.current ?? now);
    leftAt.current = undefined;
    if (isUpdatePending && away >= MINIMUM_AWAY && canReload()) {
      reloadAsync({
        reloadScreenOptions: {
          // Otherwise it is white.
          backgroundColor: colors.background,
          spinner: { color: colors.mutedForeground },
        },
      }).catch(reportError);
    } else if (now - checkedAt.current >= CHECK_INTERVAL) {
      checkedAt.current = now;
      void download();
    }
  });

  useEffect(() => {
    // The development app loads its code from the computer.
    if (!isEnabled) return;
    const subscription = AppState.addEventListener('change', onChange);
    return () => subscription.remove();
  }, []);

  return null;
}
