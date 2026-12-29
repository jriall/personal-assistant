import type { ListProjects } from '@personal-assistant/api-client';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ListControls } from '@/components/list-controls';
import { ListHeader } from '@/components/list-header';
import { ViewContent } from '@/components/view-content';
import { ViewTabs } from '@/components/view-tabs';

export type ItemView = NonNullable<ListProjects['view']>;

const tabs: { view: ItemView; label: string }[] = [
  { view: 'active', label: 'Active' },
  { view: 'archived', label: 'Archived' },
];

/** A screen for a list whose items are only active or archived. */
export function ArchiveViews({
  controls,
  addButton,
  onChange,
  children,
}: {
  /** Filters and sorting, if there are any. */
  controls?: (view: ItemView) => ReactNode;
  addButton: ReactNode;
  /** Called when the other view is chosen. */
  onChange?: () => void;
  children: (view: ItemView) => ReactNode;
}) {
  const [view, setView] = useState<ItemView>('active');
  return (
    <View className="flex-1 bg-background">
      <ListHeader>
        <ViewTabs
          tabs={tabs}
          current={view}
          onChange={(next) => {
            setView(next);
            onChange?.();
          }}
        />
        {controls && <ListControls>{controls(view)}</ListControls>}
      </ListHeader>
      <ViewContent tabs={tabs} current={view}>
        {children(view)}
      </ViewContent>
      {addButton}
    </View>
  );
}
