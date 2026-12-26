import '@/global.css';
import { PortalHost } from '@rn-primitives/portal';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useIsSignedIn } from '@/lib/session';
import { headerOptions } from '@/lib/theme';

const queryClient = new QueryClient();

export default function RootLayout() {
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
    if (!isSignedIn) queryClient.clear();
  }, [isSignedIn]);

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="account"
            options={{ ...headerOptions, headerShown: true, title: 'Account' }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
      <PortalHost />
    </QueryClientProvider>
  );
}
