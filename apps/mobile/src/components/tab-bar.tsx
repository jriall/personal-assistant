import { useRouter, useSegments, type Href } from 'expo-router';
import {
  BookOpenIcon,
  GoalIcon,
  HouseIcon,
  ListTodoIcon,
  StickyNoteIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const HEIGHT = 49;

/** `name` is the file in `app/(tabs)`. */
const tabs: { name: string; href: Href; label: string; icon: LucideIcon }[] = [
  { name: 'index', href: '/', label: 'Home', icon: HouseIcon },
  { name: 'tasks', href: '/tasks', label: 'Tasks', icon: ListTodoIcon },
  { name: 'notes', href: '/notes', label: 'Notes', icon: StickyNoteIcon },
  { name: 'books', href: '/books', label: 'Books', icon: BookOpenIcon },
  { name: 'habits', href: '/habits', label: 'Habits', icon: GoalIcon },
];

/**
 * The tabs, below every screen. Navigation's own bar would only be below the
 * screens of the tabs, so each page that opens would cover it.
 */
export function TabBar() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const segments: string[] = useSegments();
  // A page belongs to the tab that it was opened from, where Back leads.
  const [selected, setSelected] = useState('index');
  const current = segments[0] === '(tabs)' ? (segments[1] ?? 'index') : null;
  if (current && current !== selected) setSelected(current);

  return (
    <View
      role="tablist"
      className="flex-row border-border bg-card"
      style={{
        height: HEIGHT + insets.bottom,
        paddingBottom: insets.bottom,
        borderTopWidth: StyleSheet.hairlineWidth,
      }}
    >
      {tabs.map(({ name, href, label, icon: Icon }) => {
        const isSelected = name === selected;
        const color = isSelected ? colors.foreground : colors.mutedForeground;
        return (
          <Pressable
            key={name}
            role="tab"
            accessibilityLabel={label}
            aria-selected={isSelected}
            android_ripple={{ borderless: true }}
            className={cn('flex-1 items-center p-[5px]', {
              'bg-accent': isSelected,
            })}
            // Closes any pages above the tabs. A form with unsaved text asks
            // first, as it does when going back.
            onPress={() => router.dismissTo(href)}
          >
            <View className="h-7 justify-center">
              <Icon color={color} size={25} />
            </View>
            <Text
              numberOfLines={1}
              className="text-[10px] font-medium"
              style={{ color }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
