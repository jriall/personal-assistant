'use client';

import { isRefusal } from '@personal-assistant/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ErrorAlert } from '@/components/error-alert';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { approveConnection, cancelConnection, getConnection } from '@/lib/api';

const PERMISSIONS = new Map<string, string>([
  [
    'tasks:read',
    'See all your tasks, with their descriptions and the names of their projects and areas',
  ],
  ['tasks:create', 'Create tasks, including in your projects and areas'],
  [
    'tasks:update',
    'Change your tasks, including finishing and reopening them, but not change their descriptions or archive them',
  ],
  [
    'tasks:add_to_descriptions',
    'Add to the end of the descriptions of your tasks, but not change or remove what is there',
  ],
  [
    'projects:read',
    'See all your projects, with their descriptions and the names of their areas',
  ],
  ['areas:read', 'See all your areas, with their descriptions'],
  [
    'notes:read',
    'See all your notes in full, with the names of their projects and areas',
  ],
  ['notes:create', 'Create notes, including in your projects and areas'],
  [
    'books:read',
    'See all your books, with their descriptions, ratings, dates and the names of their areas',
  ],
  ['books:create', 'Create books, including in your areas'],
  [
    'books:update_status',
    'Change the status, start date and finish date of your books',
  ],
  [
    'birthdays:read',
    'See all your birthdays, with the name, date and age of each person',
  ],
  ['birthdays:create', 'Create birthdays'],
  ['birthdays:update', 'Change the name and date of your birthdays'],
]);

/** Lets the user decide whether an app, such as Claude, can connect. */
export function ConnectPage({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ['connection', id],
    queryFn: () => getConnection(id),
    // It cannot change, and cannot be loaded again once it has been answered.
    staleTime: Infinity,
  });
  const goTo = (url: string) => window.location.assign(url);
  const approve = useMutation({
    mutationFn: () => approveConnection(id),
    onSuccess: goTo,
  });
  const cancel = useMutation({
    mutationFn: () => cancelConnection(id),
    onSuccess: goTo,
  });
  // Also after it succeeds, while the browser is leaving.
  const answered = [approve, cancel].some(
    ({ isPending, isSuccess }) => isPending || isSuccess,
  );

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4">
      {query.data ? (
        <>
          <h1 className="text-xl font-semibold">
            {query.data.app} wants to connect
          </h1>
          <div className="space-y-2">
            <p>It will be able to:</p>
            <ul className="list-disc space-y-1 pl-5">
              {query.data.permissions.map((permission) => (
                <li key={permission}>
                  {PERMISSIONS.get(permission) ?? permission}
                </li>
              ))}
            </ul>
          </div>
          <p>
            <strong>
              Only allow this if you just started connecting {query.data.app}{' '}
              yourself.
            </strong>{' '}
            Otherwise, someone else may be trying to see your data.
          </p>
          <p className="text-sm text-muted-foreground">
            What it sees is sent to Anthropic. You can disconnect it at any time
            in Devices.
          </p>
          <ErrorAlert
            title="Could not answer"
            error={approve.error ?? cancel.error}
          />
          <div className="flex gap-3">
            <Button
              size="lg"
              // Disabling it would lose keyboard focus.
              aria-disabled={answered}
              onClick={() => !answered && approve.mutate()}
            >
              Allow
            </Button>
            <Button
              size="lg"
              variant="secondary"
              aria-disabled={answered}
              onClick={() => !answered && cancel.mutate()}
            >
              Cancel
            </Button>
          </div>
        </>
      ) : query.error ? (
        <>
          <h1 className="text-xl font-semibold">Connect an app</h1>
          {isRefusal(query.error) ? (
            <>
              <ErrorAlert title="Could not connect" error={query.error} />
              <p>Go back to the app and start again.</p>
            </>
          ) : (
            <LoadError title="Could not connect" queries={[query]} />
          )}
        </>
      ) : (
        <ListSkeleton label="Loading" />
      )}
    </main>
  );
}
