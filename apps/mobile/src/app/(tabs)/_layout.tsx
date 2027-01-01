import { Tabs } from 'expo-router';
import type { BottomTabNavigationOptions } from 'expo-router/js-tabs';
import { Easing, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { HeaderButtons } from '@/components/header-buttons';
import { useLoadAhead } from '@/hooks/use-load-ahead';
import { colors, headerOptions } from '@/lib/theme';

/**
 * Slides a tab in from the side that it is on in `TabBar`, pushing the last one
 * out. Navigation's own `shift` is easy to miss, because it only moves 50 px.
 */
const slideAcross = (width: number): BottomTabNavigationOptions => ({
  transitionSpec: {
    animation: 'timing',
    config: { duration: 250, easing: Easing.out(Easing.cubic) },
  },
  sceneStyleInterpolator: ({ current: { progress } }) => ({
    sceneStyle: {
      transform: [
        {
          // -1 for the tabs before the one that is open, and 1 for those after.
          translateX: progress.interpolate({
            inputRange: [-1, 1],
            outputRange: [-width, width],
          }),
        },
      ],
    },
  }),
});

export default function TabsLayout() {
  useLoadAhead();
  const isMotionReduced = useReducedMotion();
  const { width } = useWindowDimensions();
  return (
    <Tabs
      // `TabBar` is below every screen instead.
      tabBar={() => null}
      screenOptions={{
        ...headerOptions,
        // Navigation does not follow the phone's reduced motion setting.
        ...(isMotionReduced ? { animation: 'none' } : slideAcross(width)),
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
