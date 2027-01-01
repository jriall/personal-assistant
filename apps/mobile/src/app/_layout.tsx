import '@/global.css';
import { isRefusal } from '@personal-assistant/shared';
import { PortalHost } from '@rn-primitives/portal';
import {
  focusManager,
  MutationCache,
  QueryCache,
  QueryClient,
} from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { ApplyUpdates } from '@/components/apply-updates';
import { TabBar } from '@/components/tab-bar';
import { Toaster } from '@/components/toaster';
import { reportError, startErrorReports } from '@/lib/error-reports';
import { useSendWaitingTasks } from '@/hooks/use-waiting-tasks';
import { forgetImages } from '@/lib/image-files';
import {
  clearShownNotifications,
  useKeepPushAddress,
  usePushTap,
} from '@/lib/push';
import { deleteSavedLists, createPersistOptions } from '@/lib/saved-lists';
import { useIsSignedIn } from '@/lib/session';
import { deleteTemporaryFiles } from '@/lib/temporary-files';
import { colors, headerOptions } from '@/lib/theme';
import { hideToast } from '@/lib/toast';

startErrorReports();

const createQueryClient = () => {
  const queryClient = new QueryClient({
    // These errors are shown to the user, so nothing else would report them.
    queryCache: new QueryCache({ onError: reportError }),
    mutationCache: new MutationCache({ onError: reportError }),
    defaultOptions: {
      queries: {
        // What leaves memory also leaves the copy saved on the phone.
        gcTime: Infinity,
        // Once is enough for a connection that is just coming back. Trying for
        // longer would delay telling the user that there is none.
        retry: (count, error) => !isRefusal(error) && count < 1,
      },
    },
  });
  // Never saved on the phone. Otherwise searching for something again, however
  // much later, would only count as a refresh.
  queryClient.setQueryDefaults(['search'], { gcTime: 5 * 60 * 1000 });
  return queryClient;
};

/**
 * What navigation draws by itself, such as behind a screen that is opening. Its
 * default is light, which would flash between screens.
 */
const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.topBar,
    text: colors.foreground,
    border: colors.border,
  },
};

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const [persistOptions] = useState(createPersistOptions);
  const isSignedIn = useIsSignedIn();
  const isMotionReduced = useReducedMotion();

  // Refresh when the user returns to the app. This also notices if the phone
  // has been signed out from the web app.
  useEffect(() => {
    clearShownNotifications();
    const subscription = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
      if (state === 'active') clearShownNotifications();
    });
    return () => subscription.remove();
  }, []);

  useSendWaitingTasks(queryClient, isSignedIn);
  useKeepPushAddress(isSignedIn);
  usePushTap(isSignedIn, useRouter().dismissTo);

  // Nothing is being added yet, so any that are left were abandoned.
  useEffect(deleteTemporaryFiles, []);

  useEffect(() => {
    hideToast();
    if (!isSignedIn) {
      // Tasks that are waiting stay, hidden, because this is the only copy. The
      // account screen deletes them, after asking.
      queryClient.clear();
      deleteSavedLists();
      deleteTemporaryFiles();
      forgetImages();
    }
  }, [isSignedIn, queryClient]);

  return (
    <GestureHandlerRootView>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={persistOptions}
      >
        <StatusBar style="light" />
        <ThemeProvider value={navigationTheme}>
          <View className="flex-1">
            <Stack
              screenOptions={{
                headerShown: false,
                // Slides in from the right, and back again, in about 200 ms, which
                // cannot be changed on Android. Navigation does not follow the
                // phone's reduced motion setting by itself.
                animation: isMotionReduced ? 'none' : 'ios_from_right',
              }}
            >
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
                  name="search"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Search',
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
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Task',
                  }}
                />
                <Stack.Screen
                  name="tasks/[id]/repeat"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Repeat this task',
                  }}
                />
                <Stack.Screen
                  name="recurring-tasks/[id]/index"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Recurring task',
                  }}
                />
                <Stack.Screen
                  name="recurring-tasks/[id]/edit"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Edit recurring task',
                  }}
                />
                <Stack.Screen
                  name="projects/index"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Projects',
                  }}
                />
                <Stack.Screen
                  name="projects/new"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'New project',
                  }}
                />
                <Stack.Screen
                  name="projects/[id]"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Project',
                  }}
                />
                <Stack.Screen
                  name="areas/index"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Areas',
                  }}
                />
                <Stack.Screen
                  name="areas/new"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'New area',
                  }}
                />
                <Stack.Screen
                  name="areas/[id]"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Area',
                  }}
                />
                <Stack.Screen
                  name="notes/new"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'New note',
                  }}
                />
                <Stack.Screen
                  name="notes/[id]"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Note',
                  }}
                />
                <Stack.Screen
                  name="books/new"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'New book',
                  }}
                />
                <Stack.Screen
                  name="books/[id]"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Book',
                  }}
                />
                <Stack.Screen
                  name="birthdays/index"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Birthdays',
                  }}
                />
                <Stack.Screen
                  name="birthdays/new"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'New birthday',
                  }}
                />
                <Stack.Screen
                  name="birthdays/[id]"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Birthday',
                  }}
                />
                <Stack.Screen
                  name="habits/new"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'New habit',
                  }}
                />
                <Stack.Screen
                  name="habits/[id]/index"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Habit',
                  }}
                />
                <Stack.Screen
                  name="habits/[id]/edit"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'Edit habit',
                  }}
                />
                <Stack.Screen
                  name="habits/[id]/days/[date]"
                  options={{
                    ...headerOptions,
                    headerShown: true,
                    title: 'How much',
                  }}
                />
              </Stack.Protected>
              <Stack.Protected guard={!isSignedIn}>
                <Stack.Screen name="sign-in" />
              </Stack.Protected>
            </Stack>
            {isSignedIn && <Toaster />}
          </View>
          {isSignedIn && <TabBar />}
          {isSignedIn && <ApplyUpdates />}
        </ThemeProvider>
        <PortalHost />
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}
