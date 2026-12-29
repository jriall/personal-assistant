import { PlusIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { colors } from '@/lib/theme';

/** The round + button that floats over a list. */
export const AddButton = ({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={label}
    className="absolute right-4 bottom-4 size-14 items-center justify-center rounded-full bg-primary shadow-lg active:bg-primary/90"
    onPress={onPress}
  >
    <PlusIcon size={28} color={colors.primaryForeground} />
  </Pressable>
);
