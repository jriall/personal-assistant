'use client';

import type { Task } from '@personal-assistant/api-client';
import { useQuery } from '@tanstack/react-query';
import { AddTask } from '@/components/add-task';
import { ErrorAlert } from '@/components/error-alert';
import { TaskList } from '@/components/task-list';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { listTasks } from '@/lib/api';

const isActive = (task: Task) => task.archivedAt === null;

export function TaskPage() {
  const tasks = useQuery({ queryKey: ['tasks'], queryFn: listTasks });
  return (
    <div className="flex flex-col gap-6">
      <AddTask />
      {tasks.data ? (
        <Tabs defaultValue="active" className="gap-4">
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
          <TabsContent value="active">
            <TaskList
              tasks={tasks.data.filter(isActive)}
              empty="Nothing to do. Add a task above."
            />
          </TabsContent>
          <TabsContent value="archived">
            <TaskList
              tasks={tasks.data.filter((task) => !isActive(task))}
              empty="No archived tasks yet."
            />
          </TabsContent>
        </Tabs>
      ) : tasks.error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert title="Could not load your tasks" error={tasks.error} />
          <Button
            variant="outline"
            disabled={tasks.isFetching}
            onClick={() => tasks.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div role="status" aria-label="Loading tasks" className="space-y-3">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      )}
    </div>
  );
}
