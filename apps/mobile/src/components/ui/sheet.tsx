import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';

/** A panel that covers the bottom of the screen, for making one choice. */
export function Sheet({
  title,
  isOpen,
  onClose,
  children,
}: {
  title: string;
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
        className="flex-1 bg-foreground/50"
        onPress={onClose}
      />
      <View className="max-h-4/5 bg-foreground/50">
        <View
          className="shrink rounded-t-xl bg-card pt-4"
          style={{ paddingBottom: insets.bottom + 8 }}
        >
          <Text role="heading" className="px-6 pb-2 text-lg font-semibold">
            {title}
          </Text>
          <ScrollView className="shrink">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}
