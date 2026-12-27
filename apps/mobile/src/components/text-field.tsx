import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { DescriptionEditor } from '@/components/description-editor';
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

/** Rich text for the description in the same form, as Markdown. */
export const NewDescriptionField = ({
  onChange,
}: {
  onChange: (markdown: string) => void;
}) => (
  <View className="gap-2">
    <Text className="text-sm font-medium">Description</Text>
    <DescriptionEditor isFormField markdown="" onChange={onChange} />
  </View>
);
