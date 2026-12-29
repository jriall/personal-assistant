import {
  EMPTY,
  formatDate,
  fromDate,
  toDate,
  today,
  upcomingShortcuts,
  type DateShortcut,
} from '@personal-assistant/shared';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfWeek,
} from 'date-fns';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

export function DateField({
  label,
  value,
  isOverdue,
  shortcuts,
  defaultsToToday,
  isRequired,
  error,
  onChange,
}: {
  label: string;
  /** A date without a time, as YYYY-MM-DD. */
  value: string | null;
  isOverdue?: boolean;
  shortcuts?: DateShortcut[];
  /** Says that today is used if no date is chosen. */
  defaultsToToday?: boolean;
  /** Offers to cancel instead of clearing the date. */
  isRequired?: boolean;
  error?: string;
  onChange: (value: string | null) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const shown = value ? formatDate(value) : defaultsToToday ? 'Today' : EMPTY;

  return (
    <>
      <Field
        label={label}
        value={
          shown === EMPTY ? 'none' : `${shown}${isOverdue ? ', overdue' : ''}`
        }
        hasError={error !== undefined}
        onPress={() => setIsOpen(true)}
      >
        <Text
          className={cn(
            isOverdue && 'text-destructive',
            !value && defaultsToToday && 'text-muted-foreground',
          )}
        >
          {shown}
        </Text>
        {isOverdue && (
          <Text className="ml-2 font-medium text-destructive">Overdue</Text>
        )}
      </Field>
      {error && (
        <Text role="alert" className="pt-1 text-sm text-destructive">
          {error}
        </Text>
      )}
      <DateSheet
        title={label}
        value={value}
        shortcuts={shortcuts}
        isRequired={isRequired}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onChange={onChange}
      />
    </>
  );
}

/** A sheet for choosing a date, or clearing it, which closes the sheet. */
export function DateSheet({
  title,
  value,
  shortcuts = upcomingShortcuts,
  isRequired,
  suggestion,
  isOpen,
  onClose,
  onChange,
}: {
  title: string;
  /** A date without a time, as YYYY-MM-DD. */
  value: string | null;
  shortcuts?: DateShortcut[];
  /** Offers to cancel instead of clearing the date. */
  isRequired?: boolean;
  /** A date to offer first, which the calendar opens on. */
  suggestion?: string;
  isOpen: boolean;
  onClose: () => void;
  onChange: (value: string | null) => void;
}) {
  function finish(date: string | null) {
    onClose();
    if (date !== value) onChange(date);
  }

  return (
    <Sheet title={title} isOpen={isOpen} onClose={onClose}>
      <View className="gap-3 px-4 pb-2">
        {suggestion && (
          <Button onPress={() => finish(suggestion)}>
            <Text>Use {formatDate(suggestion)}</Text>
          </Button>
        )}
        <View className="flex-row gap-2">
          {shortcuts.map(({ label, days }) => (
            <Button
              key={label}
              variant="outline"
              className="flex-1 px-1"
              onPress={() => finish(fromDate(addDays(new Date(), days)))}
            >
              <Text className="text-sm">{label}</Text>
            </Button>
          ))}
        </View>
        {/* Starts afresh each time, on the month of the saved date. */}
        {isOpen && (
          <Calendar value={value ?? suggestion ?? null} onChange={finish} />
        )}
        {isRequired ? (
          <Button variant="outline" onPress={onClose}>
            <Text>Cancel</Text>
          </Button>
        ) : (
          <Button
            variant="outline"
            disabled={value === null}
            onPress={() => finish(null)}
          >
            <Text>Clear</Text>
          </Button>
        )}
      </View>
    </Sheet>
  );
}

function Calendar({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (value: string) => void;
}) {
  const [currentDate] = useState(today);
  const [month, setMonth] = useState(() => {
    const date = toDate(value ?? currentDate);
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const days = eachDayOfInterval({
    start: startOfWeek(month, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });
  return (
    <View>
      <View className="flex-row items-center justify-between">
        <Pressable
          role="button"
          accessibilityLabel="Previous month"
          className="size-12 items-center justify-center rounded-full active:bg-accent"
          onPress={() => setMonth(addMonths(month, -1))}
        >
          <ChevronLeftIcon color={colors.foreground} />
        </Pressable>
        <Text accessibilityLiveRegion="polite" className="font-medium">
          {format(month, 'MMMM yyyy')}
        </Text>
        <Pressable
          role="button"
          accessibilityLabel="Next month"
          className="size-12 items-center justify-center rounded-full active:bg-accent"
          onPress={() => setMonth(addMonths(month, 1))}
        >
          <ChevronRightIcon color={colors.foreground} />
        </Pressable>
      </View>
      <View
        className="flex-row"
        importantForAccessibility="no-hide-descendants"
      >
        {days.slice(0, 7).map((day) => (
          <Text
            key={day.getDay()}
            className="flex-1 text-center text-sm text-muted-foreground"
          >
            {format(day, 'EEEEEE')}
          </Text>
        ))}
      </View>
      <View className="flex-row flex-wrap">
        {days.map((day) => {
          const date = fromDate(day);
          const isSelected = date === value;
          return (
            <Pressable
              key={date}
              role="button"
              accessibilityLabel={formatDate(date)}
              aria-selected={isSelected}
              className="h-12 w-[14.28%] items-center justify-center"
              onPress={() => onChange(date)}
            >
              <View
                className={cn(
                  'size-10 items-center justify-center rounded-full',
                  date === currentDate && 'border border-ring',
                  isSelected && 'bg-primary',
                )}
              >
                <Text
                  className={cn(
                    !isSameMonth(day, month) &&
                      !isSelected &&
                      'text-muted-foreground',
                    isSelected && 'text-primary-foreground',
                  )}
                >
                  {day.getDate()}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
