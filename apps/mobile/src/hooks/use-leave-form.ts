import { usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

/**
 * Goes back once an item has been saved. Asks before going back sooner,
 * because that is easy to do by accident on a phone.
 */
export function useLeaveForm({
  item,
  hasText,
  isSaved,
  isNew = true,
}: {
  item:
    | 'task'
    | 'recurring task'
    | 'project'
    | 'area'
    | 'book'
    | 'note'
    | 'birthday';
  /** True if something typed would be lost. */
  hasText: boolean;
  isSaved: boolean;
  /** False when changing one that already exists. */
  isNew?: boolean;
}) {
  const router = useRouter();
  const [isDiscarded, setIsDiscarded] = useState(false);
  usePreventRemove(hasText && !isSaved && !isDiscarded, ({ repeat }) =>
    Alert.alert(
      isNew ? `Discard this ${item}?` : 'Discard your changes?',
      isNew ? 'It has not been created.' : 'They have not been saved.',
      [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            setIsDiscarded(true);
            repeat();
          },
        },
      ],
    ),
  );
  useEffect(() => {
    if (isSaved) router.back();
  }, [isSaved, router]);
}
