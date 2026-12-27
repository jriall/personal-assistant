import { DESCRIPTION_MAX } from '@personal-assistant/shared';
import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';

/** A labelled text input in the form for a new item. */
export const TextField = ({
  label,
  ...props
}: { label: string } & ComponentProps<typeof Input>) => (
  <View className="gap-2">
    <Text className="text-sm font-medium">{label}</Text>
    <Input accessibilityLabel={label} {...props} />
  </View>
);

/** Markdown, written as plain text. */
export const NewDescriptionField = (
  props: Pick<ComponentProps<typeof Input>, 'value' | 'onChangeText'>,
) => (
  <TextField
    label="Description"
    multiline
    textAlignVertical="top"
    className="min-h-24"
    maxLength={DESCRIPTION_MAX}
    {...props}
  />
);
