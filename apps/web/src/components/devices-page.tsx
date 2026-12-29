'use client';

import { countLabel, formatTime } from '@personal-assistant/shared';
import { useRef } from 'react';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { LoadMore } from '@/components/load-more';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useChange } from '@/hooks/use-change';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { usePagedList } from '@/hooks/use-paged-list';
import { endSession, listSessions } from '@/lib/api';

/** Where the user is signed in, so that they can sign out a lost phone. */
export function DevicesPage() {
  const heading = useRef<HTMLHeadingElement>(null);
  const paged = usePagedList(['sessions'], listSessions);
  const { query } = paged;
  const container = useKeepFocus(query.data);
  const signOut = useChange(
    { verb: 'sign out', item: 'device' },
    ['sessions'],
    endSession,
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="space-y-2">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-3xl font-semibold outline-none sm:text-4xl"
        >
          Devices
        </h1>
        <p className="text-muted-foreground">
          Where you are signed in, and the apps you have connected. Each is
          signed out after 30 days without use, and its last use is recorded at
          most once an hour.
        </p>
      </div>
      {query.data ? (
        <div {...container} className="outline-none">
          {/* On a phone, each device is a card instead of a row. */}
          <Table className="max-md:block">
            <TableHeader className="max-md:hidden">
              <TableRow>
                <TableHead>Device</TableHead>
                <TableHead className="w-52">Last used</TableHead>
                <TableHead className="w-52">Signed in</TableHead>
                <TableHead className="w-32">
                  <span className="sr-only">Sign out</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="max-md:block">
              {query.data.items.map((session) => {
                const name = session.deviceName ?? 'Unknown device';
                return (
                  <TableRow
                    key={session.id}
                    className="max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:py-2"
                  >
                    <TableCell className="py-3 whitespace-normal max-md:py-1 max-md:text-base">
                      {name}
                    </TableCell>
                    <TableCell className="max-md:col-span-2 max-md:row-start-2 max-md:py-0.5">
                      <DateName>Last used</DateName>
                      {formatTime(session.lastUsedAt)}
                    </TableCell>
                    <TableCell className="max-md:col-span-2 max-md:row-start-3 max-md:py-0.5">
                      <DateName>Signed in</DateName>
                      {formatTime(session.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      {session.isCurrent ? (
                        <span className="text-muted-foreground">
                          This device
                        </span>
                      ) : (
                        <Button
                          variant="outline"
                          className="text-destructive hover:text-destructive"
                          aria-label={`Sign out ${name}`}
                          // Disabling it would lose keyboard focus.
                          aria-disabled={signOut.isPending}
                          onClick={() =>
                            !signOut.isPending &&
                            signOut.mutate(session.id, {
                              // The focused button has gone.
                              onSuccess: () => heading.current?.focus(),
                            })
                          }
                        >
                          Sign out
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <TableCaption className="px-2 text-left max-md:block">
              {countLabel(query.data.total, 'device')}
            </TableCaption>
          </Table>
          <LoadMore name="devices" list={paged} />
        </div>
      ) : query.error ? (
        <LoadError title="Could not load your devices" queries={[query]} />
      ) : (
        <ListSkeleton label="Loading devices" />
      )}
    </div>
  );
}

/** Names a date on a card, which has no headings. */
const DateName = ({ children }: { children: string }) => (
  <span className="mr-2 text-muted-foreground md:hidden">{children}</span>
);
