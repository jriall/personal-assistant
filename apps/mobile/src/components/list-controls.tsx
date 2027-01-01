import type { Area, Project } from '@personal-assistant/api-client';
import {
  describeSort,
  filterOptions,
  sortDirections,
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
import { Pressable, View } from 'react-native';
import {
  OptionList,
  OptionSheet,
  type CountItems,
} from '@/components/option-sheet';
import { ScrollRow } from '@/components/scroll-row';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** The row of filters and sorting above a list. */
export const ListControls = ({
  end,
  children,
}: {
  /** Stays at the end of the row, however many filters there are. */
  end?: ReactNode;
  children: ReactNode;
}) => (
  <View className="shrink-0 flex-row items-center border-b border-border">
    <ScrollRow className="flex-1" contentContainerClassName="gap-2 px-4">
      {children}
    </ScrollRow>
    {end && <View className="pr-4">{end}</View>}
  </View>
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

/** Filters a list by one of a fixed set of choices. Null is the default. */
export function FilterControl<Value extends string>({
  name,
  options,
  count,
  value,
  disabled,
  onChange,
}: {
  name: string;
  options: Option<Value | null>[];
  count?: CountItems<Value | null>;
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
        count={count}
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
  count?: CountItems<string | null>;
  value: string | null;
  onChange: (id: string | null) => void;
}) => (
  <FilterControl
    name={name}
    options={filterOptions(name, items ?? [], {
      currentId: props.value,
      hasNone,
    })}
    disabled={!items}
    {...props}
  />
);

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
  return (
    <>
      <Control
        label={describeSort(choices, sort)}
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
      <Sheet
        title="Sort by"
        action={
          <Button variant="ghost" onPress={() => setIsOpen(false)}>
            <Text>Done</Text>
          </Button>
        }
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      >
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
              options={[...sortDirections]}
              onChoose={(chosen) =>
                onChange({ sort: current.sortKey, direction: chosen })
              }
            />
          </View>
        )}
      </Sheet>
    </>
  );
}
