import { errorMessage, isBadFile } from '@personal-assistant/shared';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

// What images and attachments have in common.

/** Plain, because it is on every page and seldom used. */
export const AddFilesButton = ({
  icon: Icon,
  label,
  disabled,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    disabled={disabled}
    className="-my-3 min-h-12 flex-row items-center gap-2 self-start pr-4 active:bg-accent"
    onPress={onPress}
  >
    <Icon size={18} color={colors.mutedForeground} />
    <Text className="text-sm text-muted-foreground">{label}</Text>
  </Pressable>
);

export const Problem = ({
  text,
  children,
}: {
  text: string;
  children: ReactNode;
}) => (
  <View className="gap-2">
    <Text role="alert" className="text-sm text-destructive">
      {text}
    </Text>
    <View className="flex-row gap-2">{children}</View>
  </View>
);

/** Says why a file could not be added, and offers to try again. */
export const FailedUpload = ({
  title,
  retryLabel,
  dismissLabel,
  error,
  onRetry,
  onDismiss,
}: {
  title: string;
  retryLabel: string;
  dismissLabel: string;
  error: Error | null;
  onRetry: () => void;
  onDismiss: () => void;
}) => (
  <Problem text={`${title}. ${error ? errorMessage(error) : ''}`}>
    {!isBadFile(error) && (
      <Button
        variant="secondary"
        accessibilityLabel={retryLabel}
        onPress={onRetry}
      >
        <Text>Retry</Text>
      </Button>
    )}
    <Button
      variant="secondary"
      accessibilityLabel={dismissLabel}
      onPress={onDismiss}
    >
      <Text>Dismiss</Text>
    </Button>
  </Problem>
);
