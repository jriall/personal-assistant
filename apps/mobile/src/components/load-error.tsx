import { errorMessage } from '@personal-assistant/shared';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

/** Fills the space where something could not be loaded. */
export const LoadError = ({
  title,
  error,
  isRetrying,
  onRetry,
}: {
  title: string;
  error: Error;
  isRetrying: boolean;
  onRetry: () => void;
}) => (
  <View className="grow justify-center gap-6 bg-background p-6">
    <View role="alert" className="gap-1">
      <Text className="text-center text-lg font-medium text-destructive">
        {title}
      </Text>
      <Text className="text-center text-muted-foreground">
        {errorMessage(error)}
      </Text>
    </View>
    <Button
      variant="secondary"
      className="self-center"
      disabled={isRetrying}
      onPress={onRetry}
    >
      <Text>{isRetrying ? 'Trying again…' : 'Try again'}</Text>
    </Button>
  </View>
);
