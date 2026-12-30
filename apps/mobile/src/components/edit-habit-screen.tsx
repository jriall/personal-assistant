import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { DetailsPlaceholder } from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { HabitForm } from '@/components/habit-form';
import { useLoadedToday } from '@/hooks/use-loaded-today';
import { habitsQuery } from '@/lib/api';

export function EditHabitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const habits = useQuery(habitsQuery);
  const { data, canRecord } = useLoadedToday(habits);
  const habit = data?.find((found) => found.id === id);
  // An old copy could replace newer changes.
  return habit && canRecord ? (
    <FormScreen>
      <HabitForm key={id} saved={habit} />
    </FormScreen>
  ) : (
    <DetailsPlaceholder kind="habit" queries={[habits]} />
  );
}
