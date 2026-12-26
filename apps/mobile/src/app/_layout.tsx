import '@/global.css';
import { isRefusal } from '@personal-assistant/shared';
import { PortalHost } from '@rn-primitives/portal';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Toaster } from '@/components/toaster';
import { useIsSignedIn } from '@/lib/session';
import { headerOptions } from '@/lib/theme';
import { hideToast } from '@/lib/toast';

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // Once is enough for a connection that is just coming back. Trying for
        // longer would delay telling the user that there is none.
        retry: (count, error) => !isRefusal(error) && count < 1,
      },
    },
  });

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const isSignedIn = useIsSignedIn();

  // Refresh when the user returns to the app. This also notices if the phone
  // has been signed out from the web app.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      focusManager.setFocused(state === 'active'),
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    hideToast();
    if (!isSignedIn) queryClient.clear();
  }, [isSignedIn, queryClient]);

  return (
    <GestureHandlerRootView>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={isSignedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="account"
              options={{
                ...headerOptions,
                headerShown: true,
                title: 'Account',
              }}
            />
            <Stack.Screen
              name="tasks/new"
              options={{
                ...headerOptions,
                headerShown: true,
                title: 'New task',
              }}
            />
            <Stack.Screen
              name="tasks/[id]"
              options={{ ...headerOptions, headerShown: true, title: 'Task' }}
            />
          </Stack.Protected>
          <Stack.Protected guard={!isSignedIn}>
            <Stack.Screen name="sign-in" />
          </Stack.Protected>
        </Stack>
        {isSignedIn && <Toaster />}
        <PortalHost />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
