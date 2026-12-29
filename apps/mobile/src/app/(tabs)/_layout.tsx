import { Link, Tabs } from 'expo-router';
import {
  BookOpenIcon,
  CakeIcon,
  CircleUserRoundIcon,
  FolderIcon,
  LayersIcon,
  ListTodoIcon,
  SearchIcon,
  StickyNoteIcon,
} from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useLoadAhead } from '@/hooks/use-load-ahead';
import { colors, headerOptions } from '@/lib/theme';

export default function TabsLayout() {
  useLoadAhead();
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        headerRight: () => (
          <View className="flex-row">
            {/* Material Design allows no more than five tabs. */}
            <Link href="/birthdays" asChild>
              <Pressable
                role="button"
                accessibilityLabel="Birthdays"
                className="size-12 items-center justify-center"
              >
                <CakeIcon color={colors.primary} />
              </Pressable>
            </Link>
            <Link href="/search" asChild>
              <Pressable
                role="button"
                accessibilityLabel="Search"
                className="size-12 items-center justify-center"
              >
                <SearchIcon color={colors.primary} />
              </Pressable>
            </Link>
            <Link href="/account" asChild>
              <Pressable
                role="button"
                accessibilityLabel="Account"
                className="size-12 items-center justify-center"
              >
                <CircleUserRoundIcon color={colors.primary} />
              </Pressable>
            </Link>
          </View>
        ),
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
        name="projects"
        options={{
          title: 'Projects',
          tabBarIcon: ({ color, size }) => (
            <FolderIcon color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="areas"
        options={{
          title: 'Areas',
          tabBarIcon: ({ color, size }) => (
            <LayersIcon color={color} size={size} />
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
