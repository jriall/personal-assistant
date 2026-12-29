import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddButton } from '@/components/add-button';
import { ArchiveViews, type ItemView } from '@/components/archive-views';
import { BirthdayRow } from '@/components/birthday-row';
import { ItemList } from '@/components/item-list';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { useToday } from '@/hooks/use-today';
import { birthdayPages, birthdaysQuery } from '@/lib/api';

/** Birthdays, always the soonest first. */
export function BirthdayListScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    // Other lists have the tab bar below them, which keeps them above Android's
    // navigation bar.
    <View
      testID="birthday-screen"
      className="flex-1 bg-background"
      style={{ paddingBottom: insets.bottom }}
    >
      <ArchiveViews
        addButton={
          <AddButton
            label="New birthday"
            onPress={() => router.navigate('/birthdays/new')}
          />
        }
      >
        {(view) => <BirthdayList key={view} view={view} />}
      </ArchiveViews>
    </View>
  );
}

function BirthdayList({ view }: { view: ItemView }) {
  // The copy has both views.
  const saved = useSavedList(birthdaysQuery);
  const birthdays = usePagedList(
    birthdayPages({ view }),
    saved && {
      ...saved,
      items: saved.items.filter(
        ({ archivedAt }) => (archivedAt === null) === (view === 'active'),
      ),
    },
  );
  // Draws the rows again on another day, because they count the days left.
  const today = useToday();
  return (
    <ItemList
      key={today}
      item="birthday"
      list={birthdays}
      empty={view === 'archived' ? 'Nothing is archived.' : 'No birthdays yet.'}
    >
      {(birthday) => <BirthdayRow birthday={birthday} />}
    </ItemList>
  );
}
