import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

/** A panel that covers the bottom of the screen, for making one choice. */
export function Sheet({
  title,
  action,
  isOpen,
  onClose,
  children,
}: {
  title: string;
  /** A button beside the title, such as Done. */
  action?: ReactNode;
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      visible={isOpen}
      // Called by Android's back gesture.
      onRequestClose={onClose}
    >
      <Pressable
        role="button"
        accessibilityLabel="Close"
        className="flex-1 bg-black/50"
        onPress={onClose}
      />
      <View className="max-h-4/5 bg-black/50">
        <View
          className="shrink rounded-t-xl bg-card pt-4"
          style={{ paddingBottom: insets.bottom + 8 }}
        >
          <View className="flex-row items-center gap-3 pr-3 pb-2 pl-6">
            <Text role="heading" className="flex-1 text-lg font-semibold">
              {title}
            </Text>
            {action}
          </View>
          <ScrollView className="shrink">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** One of the actions that a sheet offers. */
export const SheetButton = ({
  icon: Icon,
  label,
  description,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  /** What it does, if the label is not enough. */
  description?: string;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={label}
    accessibilityHint={description}
    className="min-h-14 flex-row items-center gap-4 px-6 py-2 active:bg-accent"
    onPress={onPress}
  >
    <Icon size={22} color={colors.mutedForeground} />
    <View className="shrink">
      <Text>{label}</Text>
      {description && (
        <Text className="text-sm text-muted-foreground">{description}</Text>
      )}
    </View>
  </Pressable>
);
