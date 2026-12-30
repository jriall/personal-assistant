import { HabitDetails } from '@/components/habit-details';

export default async function Habit({ params }: PageProps<'/habits/[id]'>) {
  const { id } = await params;
  return <HabitDetails id={id} />;
}
