import { RecurringTaskDetails } from '@/components/recurring-task-details';

export default async function RecurringTask({
  params,
}: PageProps<'/recurring-tasks/[id]'>) {
  const { id } = await params;
  return <RecurringTaskDetails id={id} />;
}
