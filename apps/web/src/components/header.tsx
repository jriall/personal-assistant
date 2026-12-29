'use client';

import { useMutation } from '@tanstack/react-query';
import { LogOutIcon, MonitorSmartphoneIcon, SearchIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ErrorAlert } from '@/components/error-alert';
import { SEARCH_INPUT_ID } from '@/components/search-page';
import { Button } from '@/components/ui/button';
import { signOut } from '@/lib/api';
import { HOME } from '@/lib/home';
import { cn } from '@/lib/utils';

const mainPages = [
  // A recurring task opens from a tab of the tasks.
  { path: '/tasks', also: '/recurring-tasks', href: HOME, label: 'Tasks' },
  { path: '/notes', href: '/notes', label: 'Notes' },
  { path: '/books', href: '/books', label: 'Books' },
];

/** Opened less often, so they stand out less. */
const otherPages = [
  { path: '/projects', href: '/projects', label: 'Projects' },
  { path: '/areas', href: '/areas', label: 'Areas' },
  { path: '/birthdays', href: '/birthdays', label: 'Birthdays' },
];

export function Header() {
  const pathname = usePathname();
  const leave = useMutation({
    mutationFn: signOut,
    onSuccess: () => window.location.assign('/sign-in'),
  });
  return (
    <header>
      <div className="bg-top-bar text-primary">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 px-4 pt-3 sm:px-6 wide:h-18 wide:flex-nowrap wide:gap-8 wide:pt-0">
          <Link
            href={HOME}
            className="mr-auto text-xl font-semibold sm:text-2xl wide:mr-0"
          >
            Personal Assistant
          </Link>
          <nav
            aria-label="Main"
            // A line of its own, unless there is room beside the name.
            className="order-last flex w-full items-center justify-between gap-2 overflow-x-auto py-3 sm:justify-start sm:gap-6 wide:order-none wide:w-auto wide:overflow-visible wide:py-0"
          >
            <PageLinks pages={mainPages} className="text-sm sm:text-lg" />
            <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
            <PageLinks
              pages={otherPages}
              className="text-sm text-muted-foreground aria-[current]:text-primary sm:text-base"
            />
          </nav>
          <Link
            href="/search"
            aria-label="Search"
            title="Search"
            aria-current={pathname === '/search' ? 'page' : undefined}
            className="rounded-md p-1.5 outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-primary/15 wide:ml-auto"
            onClick={(event) => {
              if (pathname !== '/search') return;
              // Already there, so start a new search instead.
              event.preventDefault();
              const input = document.getElementById(SEARCH_INPUT_ID);
              if (input instanceof HTMLInputElement) input.select();
            }}
          >
            <SearchIcon aria-hidden className="size-5" />
          </Link>
          <Link
            href="/devices"
            aria-current={pathname === '/devices' ? 'page' : undefined}
            title="Devices"
            className="rounded-md p-1.5 text-sm font-medium underline-offset-4 hover:underline aria-[current]:underline max-sm:aria-[current]:bg-primary/15 sm:p-0"
          >
            <MonitorSmartphoneIcon aria-hidden className="size-5 sm:hidden" />
            <span className="sr-only sm:not-sr-only">Devices</span>
          </Link>
          <Button
            variant="ghost"
            title="Sign out"
            className="px-1.5 hover:bg-primary/15 hover:text-primary sm:px-2.5"
            disabled={leave.isPending}
            onClick={() => leave.mutate()}
          >
            <LogOutIcon aria-hidden className="size-5 sm:hidden" />
            <span className="sr-only sm:not-sr-only">Sign out</span>
          </Button>
        </div>
      </div>
      <ErrorAlert title="Could not sign out" error={leave.error} />
    </header>
  );
}

type PageLink = { path: string; also?: string; href: string; label: string };

function PageLinks({
  pages,
  className,
}: {
  pages: PageLink[];
  className: string;
}) {
  const pathname = usePathname();
  return pages.map(({ path, also, href, label }) => (
    <Link
      key={path}
      href={href}
      aria-current={
        pathname === path
          ? 'page'
          : // On the page of one item from the list.
            [path, also].some(
              (parent) => parent && pathname.startsWith(`${parent}/`),
            ) || undefined
      }
      className={cn(
        'underline-offset-4 hover:underline aria-[current]:underline',
        className,
      )}
    >
      {label}
    </Link>
  ));
}
