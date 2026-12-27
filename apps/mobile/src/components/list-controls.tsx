import type { Area, Project } from '@personal-assistant/api-client';
import {
  filterOptions,
  type Option,
  type Sort,
  type SortChoice,
} from '@personal-assistant/shared';
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { OptionList, OptionSheet } from '@/components/option-sheet';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** The row of filters and sorting above a list. */
export const ListControls = ({ children }: { children: ReactNode }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    // A long list below would otherwise squash this row.
    className="shrink-0 grow-0 border-b border-border"
    contentContainerClassName="gap-2 px-4"
  >
    {children}
  </ScrollView>
);

/** Shows one filter or the sort, and stands out when it is in use. */
const Control = ({
  label,
  text,
  icon: Icon,
  isActive,
  disabled,
  onPress,
}: {
  /** For screen readers. */
  label: string;
  text: string;
  icon: LucideIcon;
  isActive: boolean;
  disabled?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={label}
    disabled={disabled}
    // The space around the outline can be tapped too.
    className="h-12 justify-center"
    onPress={onPress}
  >
    <View
      className={cn(
        'h-9 max-w-56 flex-row items-center gap-1.5 rounded-full border border-input px-3',
        isActive && 'border-ring bg-accent',
      )}
    >
      <Text numberOfLines={1} className="shrink text-sm">
        {text}
      </Text>
      <Icon size={14} color={colors.mutedForeground} />
    </View>
  </Pressable>
);

/** Filters a list by one of a fixed set of choices. Null shows everything. */
export function FilterControl<Value extends string>({
  name,
  options,
  value,
  disabled,
  onChange,
}: {
  name: string;
  options: Option<Value | null>[];
  value: Value | null;
  disabled?: boolean;
  onChange: (value: Value | null) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const text =
    options.find((option) => option.value === value)?.label ?? 'Unknown';
  return (
    <>
      <Control
        label={`Filter by ${name}: ${text}`}
        text={text}
        icon={ChevronDownIcon}
        isActive={value !== null}
        disabled={disabled}
        onPress={() => setIsOpen(true)}
      />
      <OptionSheet
        title={`Filter by ${name}`}
        value={value}
        options={options}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onChange={onChange}
      />
    </>
  );
}

/** Filters a list by the project or area that its items are in. */
export const PlaceFilterControl = ({
  name,
  items,
  hasNone,
  ...props
}: {
  name: 'project' | 'area';
  /** Undefined until they have loaded. */
  items: (Project | Area)[] | undefined;
  /** Whether to offer what is not in any project or area. */
  hasNone?: boolean;
  value: string | null;
  onChange: (id: string | null) => void;
}) => (
  <FilterControl
    name={name}
    options={filterOptions(name, items ?? [], { hasNone })}
    disabled={!items}
    {...props}
  />
);

const directions = [
  { value: 'asc', label: 'Ascending' },
  { value: 'desc', label: 'Descending' },
] as const;

export function SortControl<Key extends string>({
  choices,
  sort,
  onChange,
}: {
  choices: SortChoice<Key>[];
  sort: Sort<Key>;
  onChange: (sort: Sort<Key>) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const current = choices.find(({ sortKey }) => sortKey === sort.sort);
  const direction = sort.direction ?? 'asc';
  const directionLabel = direction === 'asc' ? 'ascending' : 'descending';
  return (
    <>
      <Control
        label={
          current
            ? `Sort: ${current.label}, ${directionLabel}`
            : 'Sort: default'
        }
        text={current?.label ?? 'Sort'}
        icon={
          !current
            ? ArrowUpDownIcon
            : direction === 'asc'
              ? ArrowUpIcon
              : ArrowDownIcon
        }
        isActive={current !== undefined}
        onPress={() => setIsOpen(true)}
      />
      {/* Stays open, so that both parts can be chosen. */}
      <Sheet title="Sort by" isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <OptionList<Key | null>
          value={current?.sortKey ?? null}
          options={[
            { value: null, label: 'Default order' },
            ...choices.map(({ sortKey, label }) => ({ value: sortKey, label })),
          ]}
          onChoose={(key) =>
            onChange(key === null ? {} : { sort: key, direction })
          }
        />
        {current && (
          <View className="mt-2 border-t border-border pt-2">
            <OptionList
              value={direction}
              options={[...directions]}
              onChoose={(chosen) =>
                onChange({ sort: current.sortKey, direction: chosen })
              }
            />
          </View>
        )}
        <Button className="mx-6 mt-2" onPress={() => setIsOpen(false)}>
          <Text>Done</Text>
        </Button>
      </Sheet>
    </>
  );
}
