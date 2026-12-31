import type { BirthdayRow as Birthday } from '@personal-assistant/shared';
import { CakeIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { HomeRowIcon } from '@/components/home-row';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

/** Does not open, because the screen of a birthday is only for changing it. */
export const HomeBirthday = ({ birthday }: { birthday: Birthday }) => (
  <View accessible accessibilityLabel={birthday.text} className="flex-row pr-4">
    <HomeRowIcon>
      <CakeIcon size={24} color={colors.mutedForeground} />
    </HomeRowIcon>
    <Text className="flex-1 py-3">{birthday.text}</Text>
  </View>
);
