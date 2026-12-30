import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

/** A name with an icon, such as that of the project that something is in. */
export const Place = ({
  icon: Icon,
  name,
}: {
  icon: LucideIcon;
  name: string;
}) => (
  <View className="max-w-full flex-row items-center gap-1">
    <Icon size={14} color={colors.mutedForeground} />
    <Text numberOfLines={1} className="shrink text-sm text-muted-foreground">
      {name}
    </Text>
  </View>
);
