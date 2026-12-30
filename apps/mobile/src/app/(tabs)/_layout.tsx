import { Tabs } from 'expo-router';
import {
  BookOpenIcon,
  GoalIcon,
  HouseIcon,
  ListTodoIcon,
  StickyNoteIcon,
} from 'lucide-react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { HeaderButtons } from '@/components/header-buttons';
import { useLoadAhead } from '@/hooks/use-load-ahead';
import { colors, headerOptions } from '@/lib/theme';

export default function TabsLayout() {
  useLoadAhead();
  const isMotionReduced = useReducedMotion();
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        // Takes 150 ms. A slide would suggest that one tab leads to another.
        animation: isMotionReduced ? 'none' : 'fade',
        headerRight: () => <HeaderButtons />,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.foreground,
        tabBarActiveBackgroundColor: colors.accent,
        tabBarInactiveTintColor: colors.mutedForeground,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <HouseIcon color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tasks',
          tabBarIcon: ({ color, size }) => (
            <ListTodoIcon color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="notes"
        options={{
          title: 'Notes',
          tabBarIcon: ({ color, size }) => (
            <StickyNoteIcon color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="books"
        options={{
          title: 'Books',
          tabBarIcon: ({ color, size }) => (
            <BookOpenIcon color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="habits"
        options={{
          title: 'Habits',
          tabBarIcon: ({ color, size }) => (
            <GoalIcon color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
