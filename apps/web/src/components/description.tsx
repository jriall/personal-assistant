'use client';

import type { Task } from '@personal-assistant/api-client';
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';

const Loading = () => (
  <div role="status" aria-label="Loading description">
    <Skeleton className="h-24 max-w-3xl" />
  </div>
);

// The editor is large and only works in a browser.
const DescriptionEditor = dynamic(
  () => import('@/components/description-editor'),
  { ssr: false, loading: Loading },
);

export const Description = ({ task }: { task: Task }) => (
  <DescriptionEditor key={task.id} task={task} />
);
