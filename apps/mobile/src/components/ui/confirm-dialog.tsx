import { Modal, Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

/** Asks before doing something that the app cannot undo. */
export const ConfirmDialog = ({
  title,
  description,
  cancelLabel = 'Cancel',
  confirmLabel,
  isOpen,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  cancelLabel?: string;
  confirmLabel: string;
  isOpen: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) => (
  <Modal
    transparent
    statusBarTranslucent
    navigationBarTranslucent
    animationType="fade"
    visible={isOpen}
    // Called by Android's back gesture.
    onRequestClose={onClose}
  >
    <View className="flex-1 justify-center p-6">
      <Pressable
        role="button"
        accessibilityLabel="Close"
        className="absolute inset-0 bg-black/50"
        onPress={onClose}
      />
      <View role="alertdialog" className="gap-6 rounded-xl bg-card p-6">
        <View className="gap-1">
          <Text role="heading" className="text-lg font-semibold">
            {title}
          </Text>
          <Text className="text-muted-foreground">{description}</Text>
        </View>
        <View className="flex-row flex-wrap justify-end gap-2">
          <Button variant="outline" onPress={onClose}>
            <Text>{cancelLabel}</Text>
          </Button>
          <Button
            className="bg-destructive/15 active:bg-destructive/25"
            onPress={onConfirm}
          >
            <Text className="text-destructive">{confirmLabel}</Text>
          </Button>
        </View>
      </View>
    </View>
  </Modal>
);
