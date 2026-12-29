import { useRouter, type Href } from 'expo-router';
import {
  CakeIcon,
  CircleUserRoundIcon,
  FolderIcon,
  LayersIcon,
  MenuIcon,
  SearchIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Opened less often than the tabs. */
const menu: { href: Href; label: string; icon: LucideIcon }[] = [
  { href: '/projects', label: 'Projects', icon: FolderIcon },
  { href: '/areas', label: 'Areas', icon: LayersIcon },
  { href: '/birthdays', label: 'Birthdays', icon: CakeIcon },
  { href: '/account', label: 'Account', icon: CircleUserRoundIcon },
];

/** Search, and a menu of the pages that have no tab. */
export function HeaderButtons() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <View className="flex-row">
      <HeaderButton
        label="Search"
        icon={SearchIcon}
        onPress={() => router.navigate('/search')}
      />
      <HeaderButton
        label="Menu"
        icon={MenuIcon}
        onPress={() => setIsOpen(true)}
      />
      <Sheet title="Menu" isOpen={isOpen} onClose={() => setIsOpen(false)}>
        {menu.map(({ href, label, icon: Icon }) => (
          <Pressable
            key={label}
            role="button"
            accessibilityLabel={label}
            className="min-h-14 flex-row items-center gap-4 px-6 active:bg-accent"
            onPress={() => {
              setIsOpen(false);
              router.navigate(href);
            }}
          >
            <Icon color={colors.mutedForeground} />
            <Text className="shrink">{label}</Text>
          </Pressable>
        ))}
      </Sheet>
    </View>
  );
}

export const HeaderButton = ({
  label,
  icon: Icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={label}
    disabled={disabled}
    className={cn(
      'size-12 items-center justify-center',
      disabled && 'opacity-50',
    )}
    onPress={onPress}
  >
    <Icon color={colors.primary} />
  </Pressable>
);
