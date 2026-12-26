import { TaskDetails } from '@/components/task-details';

export default async function Task({ params }: PageProps<'/tasks/[id]'>) {
  const { id } = await params;
  return <TaskDetails id={id} />;
}
