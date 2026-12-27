import { usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

/**
 * Goes back once a new item has been created. Asks before going back sooner,
 * because that is easy to do by accident on a phone.
 */
export function useLeaveForm({
  item,
  hasText,
  isCreated,
}: {
  item: 'task' | 'project' | 'area' | 'book' | 'note';
  /** True if something typed would be lost. */
  hasText: boolean;
  isCreated: boolean;
}) {
  const router = useRouter();
  const [isDiscarded, setIsDiscarded] = useState(false);
  usePreventRemove(hasText && !isCreated && !isDiscarded, ({ repeat }) =>
    Alert.alert(`Discard this ${item}?`, 'It has not been created.', [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setIsDiscarded(true);
          repeat();
        },
      },
    ]),
  );
  useEffect(() => {
    if (isCreated) router.back();
  }, [isCreated, router]);
}
