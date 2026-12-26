import type { ListProjects } from '@personal-assistant/api-client';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ViewTabs } from '@/components/view-tabs';

export type ItemView = NonNullable<ListProjects['view']>;

const tabs: { view: ItemView; label: string }[] = [
  { view: 'active', label: 'Active' },
  { view: 'archived', label: 'Archived' },
];

/** A screen for a list whose items are only active or archived. */
export function ArchiveViews({
  children,
}: {
  children: (view: ItemView) => ReactNode;
}) {
  const [view, setView] = useState<ItemView>('active');
  return (
    <View className="flex-1 bg-background">
      <ViewTabs tabs={tabs} current={view} onChange={setView} />
      {children(view)}
    </View>
  );
}
