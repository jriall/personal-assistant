import { PlusIcon } from 'lucide-react-native';
import { ShrinkingPressable } from '@/components/ui/shrinking-pressable';
import { colors } from '@/lib/theme';

/** The round + button that floats over a list. */
export const AddButton = ({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) => (
  <ShrinkingPressable
    role="button"
    accessibilityLabel={label}
    className="absolute right-4 bottom-4 size-14 items-center justify-center rounded-full bg-primary shadow-lg active:bg-primary/90"
    onPress={onPress}
  >
    <PlusIcon size={28} color={colors.primaryForeground} />
  </ShrinkingPressable>
);
