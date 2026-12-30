import { useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Column = {
  key: string;
  /** From 0 to 1 of the chart's height. Null leaves a gap. */
  height: number | null;
  /** Darker for what fell short. */
  isStrong: boolean;
  value: string;
  label: string;
};

/**
 * Columns over time. The line above says what one of them is: the last, until
 * a finger touches another or slides to it. A screen reader moves between them
 * by swiping up and down.
 */
export function ColumnChart({
  title,
  columns,
  ticks = [],
  target,
  first,
  last,
}: {
  title: string;
  columns: Column[];
  /** Lines behind the columns, with labels on the left. */
  ticks?: { height: number; label: string }[];
  /** A dashed line over the columns, which is explained below them. */
  target?: { height: number; label: string };
  first: string;
  last: string;
}) {
  const [chosenKey, setChosenKey] = useState<string>();
  const [width, setWidth] = useState(0);
  const found = columns.findIndex(({ key }) => key === chosenKey);
  const index = found === -1 ? columns.length - 1 : found;
  const chosen = columns[index];

  const choose = (next: number) => setChosenKey(columns[next]?.key);
  const touch = ({ nativeEvent }: GestureResponderEvent) => {
    if (width === 0) return;
    const touched = Math.floor(
      (nativeEvent.locationX / width) * columns.length,
    );
    choose(Math.min(columns.length - 1, Math.max(0, touched)));
  };

  return (
    <View className="gap-1">
      <Text role="heading" className="text-lg font-semibold">
        {title}
      </Text>
      <View className="mb-4 flex-row flex-wrap gap-x-2">
        <Text className="text-sm font-medium">{chosen?.value}</Text>
        <Text className="text-sm text-muted-foreground">{chosen?.label}</Text>
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={title}
        accessibilityValue={{
          text: chosen && `${chosen.value}, ${chosen.label}`,
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) =>
          choose(
            Math.min(
              columns.length - 1,
              Math.max(0, index + (actionName === 'increment' ? 1 : -1)),
            ),
          )
        }
        // Positions are then within the chart, not one of its columns.
        pointerEvents="box-only"
        className={cn(
          'h-45 flex-row items-end border-b border-input',
          ticks.length > 0 && 'ml-11',
        )}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={touch}
        onResponderMove={touch}
      >
        {ticks.map(({ height, label }) => (
          <View
            key={label}
            className={cn(
              'absolute inset-x-0',
              // The line at the bottom is already there.
              height > 0 && 'border-t border-muted',
            )}
            style={{ bottom: `${height * 100}%` }}
          >
            <Text className="absolute -top-2 -left-11 w-9 text-right text-xs text-muted-foreground">
              {label}
            </Text>
          </View>
        ))}
        {columns.map((column) => (
          <View
            key={column.key}
            className={cn(
              'h-full flex-1 items-center justify-end',
              // There is no room for more between the weeks of a year.
              columns.length > 26 ? 'px-[0.5px]' : 'px-px',
            )}
          >
            <View
              className={cn(
                'w-full max-w-6 rounded-t-sm',
                column.isStrong ? 'bg-pill-green' : 'bg-level-2',
                // The others step back.
                chosenKey !== undefined && column !== chosen && 'opacity-50',
              )}
              style={{ height: `${(column.height ?? 0) * 100}%` }}
            />
          </View>
        ))}
        {target && (
          <View
            className="absolute inset-x-0 border-t border-dashed border-foreground"
            style={{ bottom: `${target.height * 100}%` }}
          />
        )}
      </View>
      <View
        className={cn(
          'flex-row justify-between gap-2 pt-0.5',
          ticks.length > 0 && 'pl-11',
        )}
      >
        <Text className="text-xs text-muted-foreground">{first}</Text>
        {target && (
          <View className="shrink flex-row items-center gap-1.5">
            <View className="w-5 border-t border-dashed border-foreground" />
            <Text className="shrink text-xs">{`Target ${target.label}`}</Text>
          </View>
        )}
        <Text className="text-xs text-muted-foreground">{last}</Text>
      </View>
    </View>
  );
}
