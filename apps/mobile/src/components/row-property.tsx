import type { DateShortcut, Option } from '@personal-assistant/shared';
import { formatDate } from '@personal-assistant/shared';
import { useState, type ReactNode } from 'react';
import { Pressable } from 'react-native';
import { DateSheet } from '@/components/date-field';
import { OptionLabel, OptionSheet } from '@/components/option-sheet';

// A property of an item in a list, which can be changed without opening the
// item. Nothing is shown for one that is empty.

type Props<Value> = {
  /** Names the property. */
  label: string;
  /** The item it belongs to, to tell rows apart in a screen reader. */
  itemName: string;
  value: Value;
  /** How to show the value, if not in the same way as in its sheet. */
  children?: ReactNode;
};

export function OptionProperty<Value extends string | number | null>({
  label,
  itemName,
  value,
  options,
  quiet,
  children,
  onChange,
}: Props<Value> & {
  options: Option<Value>[];
  /** The value to show without a colour, because it is usual in the list. */
  quiet?: string;
  onChange: (value: Value) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  // None for a value added to the API after this app was built.
  const selected = options.find((option) => option.value === value);
  if (value === null || !selected) return null;
  return (
    <>
      <RowButton
        label={`${label} of ${itemName}: ${selected.spokenLabel ?? selected.label}`}
        onPress={() => setIsOpen(true)}
      >
        {children ?? (
          <OptionLabel
            option={selected}
            isQuiet={quiet !== undefined && value === quiet}
          />
        )}
      </RowButton>
      <OptionSheet
        title={label}
        value={value}
        options={options}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onChange={onChange}
      />
    </>
  );
}

export function DateProperty({
  label,
  itemName,
  value,
  shortcuts,
  children,
  onChange,
}: Props<string | null> & {
  shortcuts?: DateShortcut[];
  children: ReactNode;
  onChange: (value: string | null) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  if (!value) return null;
  return (
    <>
      <RowButton
        label={`${label} of ${itemName}: ${formatDate(value)}`}
        onPress={() => setIsOpen(true)}
      >
        {children}
      </RowButton>
      <DateSheet
        title={label}
        value={value}
        shortcuts={shortcuts}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onChange={onChange}
      />
    </>
  );
}

const RowButton = ({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={label}
    // Taller than what it shows, and reaching halfway to the next property, so
    // that a tap does not miss and open the item.
    className="min-h-10 max-w-full justify-center rounded-md active:bg-accent"
    hitSlop={{ left: 6, right: 6 }}
    onPress={onPress}
  >
    {children}
  </Pressable>
);
