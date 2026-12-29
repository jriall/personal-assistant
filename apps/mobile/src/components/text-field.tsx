import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { DescriptionEditor } from '@/components/description-editor';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';

/** A labelled text input in a form that saves with a button. */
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
export const DescriptionField = ({
  markdown = '',
  onChange,
}: {
  /** What it starts with. */
  markdown?: string;
  onChange: (markdown: string) => void;
}) => (
  <View className="gap-2">
    <Text className="text-sm font-medium">Description</Text>
    <DescriptionEditor isFormField markdown={markdown} onChange={onChange} />
  </View>
);
