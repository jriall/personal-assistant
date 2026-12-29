import type { Birthday } from '@personal-assistant/api-client';
import { describeNext, formatBirthday } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { RowPressable } from '@/components/ui/row-pressable';

/** A birthday, which opens when tapped. */
export function BirthdayRow({ birthday }: { birthday: Birthday }) {
  const router = useRouter();
  const date = formatBirthday(birthday);
  const next = describeNext(birthday);
  return (
    <RowPressable
      accessibilityLabel={[birthday.name, date, next]
        .filter(Boolean)
        .join(', ')}
      onPress={() =>
        router.navigate({
          pathname: '/birthdays/[id]',
          params: { id: birthday.id },
        })
      }
      className="min-h-12 justify-center gap-1 border-b border-border bg-background px-4 py-2"
    >
      <Text className="font-medium">{birthday.name}</Text>
      <View className="flex-row flex-wrap gap-x-3">
        <Text className="text-sm text-muted-foreground">{date}</Text>
        {next && <Text className="text-sm">{next}</Text>}
      </View>
    </RowPressable>
  );
}
