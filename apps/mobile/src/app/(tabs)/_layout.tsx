import { Tabs } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { HeaderButtons } from '@/components/header-buttons';
import { useLoadAhead } from '@/hooks/use-load-ahead';
import { colors, headerOptions } from '@/lib/theme';

export default function TabsLayout() {
  useLoadAhead();
  const isMotionReduced = useReducedMotion();
  return (
    <Tabs
      // `TabBar` is below every screen instead.
      tabBar={() => null}
      screenOptions={{
        ...headerOptions,
        // Takes 150 ms. A slide would suggest that one tab leads to another.
        animation: isMotionReduced ? 'none' : 'fade',
        headerRight: () => <HeaderButtons />,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
      <Tabs.Screen name="notes" options={{ title: 'Notes' }} />
      <Tabs.Screen name="books" options={{ title: 'Books' }} />
      <Tabs.Screen name="habits" options={{ title: 'Habits' }} />
    </Tabs>
  );
}
