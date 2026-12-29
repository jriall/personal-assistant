import { Tabs } from 'expo-router';
import {
  BookOpenIcon,
  ListTodoIcon,
  StickyNoteIcon,
} from 'lucide-react-native';
import { HeaderButtons } from '@/components/header-buttons';
import { useLoadAhead } from '@/hooks/use-load-ahead';
import { colors, headerOptions } from '@/lib/theme';

export default function TabsLayout() {
  useLoadAhead();
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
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
    </Tabs>
  );
}
