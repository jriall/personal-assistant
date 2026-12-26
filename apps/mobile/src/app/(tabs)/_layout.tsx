import { Link, Tabs } from 'expo-router';
import { CircleUserRoundIcon, ListTodoIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { colors, headerOptions } from '@/lib/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        headerRight: () => (
          <Link href="/account" asChild>
            <Pressable
              role="button"
              accessibilityLabel="Account"
              className="size-12 items-center justify-center"
            >
              <CircleUserRoundIcon color={colors.primary} />
            </Pressable>
          </Link>
        ),
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.ring,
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
    </Tabs>
  );
}
