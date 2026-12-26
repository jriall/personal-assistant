import { Suspense } from 'react';
import { TaskPage } from '@/components/task-page';

export default function Tasks() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <TaskPage />
    </Suspense>
  );
}
