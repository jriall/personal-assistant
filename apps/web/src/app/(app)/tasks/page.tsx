import { Suspense } from 'react';
import { TaskListPage } from '@/components/task-list-page';

export default function Tasks() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <TaskListPage />
    </Suspense>
  );
}
