import {
  ArchiveIcon,
  CircleCheckIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const icons: Record<string, LucideIcon | undefined> = {
  completed: CircleCheckIcon,
  archived: ArchiveIcon,
};

/** The row above a list that chooses which of its views to show. */
export const ViewTabs = <View extends string>({
  tabs,
  current,
  onChange,
}: {
  tabs: { view: View; label: string }[];
  current: View;
  onChange: (view: View) => void;
}) => (
  <ScrollView
    horizontal
    role="tablist"
    showsHorizontalScrollIndicator={false}
    // A long list below would otherwise squash this row.
    className="shrink-0 grow-0 border-b border-border"
    contentContainerClassName="px-2"
  >
    {tabs.map(({ view, label }) => {
      const isCurrent = view === current;
      const Icon = icons[view];
      return (
        <Pressable
          key={view}
          role="tab"
          aria-selected={isCurrent}
          className={cn(
            'h-12 flex-row items-center gap-1.5 border-b-2 border-transparent px-3',
            isCurrent && 'border-foreground',
          )}
          onPress={() => onChange(view)}
        >
          {Icon && (
            <Icon
              size={16}
              color={isCurrent ? colors.foreground : colors.mutedForeground}
            />
          )}
          <Text className={cn(!isCurrent && 'text-muted-foreground')}>
            {label}
          </Text>
        </Pressable>
      );
    })}
  </ScrollView>
);
