import type { Birthday } from '@personal-assistant/api-client';
import { describeNext, formatBirthday } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';

/** A birthday, which opens when tapped. */
export function BirthdayRow({ birthday }: { birthday: Birthday }) {
  const router = useRouter();
  const date = formatBirthday(birthday);
  const next = describeNext(birthday);
  return (
    <Pressable
      role="button"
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
    </Pressable>
  );
}
