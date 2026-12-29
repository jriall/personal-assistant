'use client';

import { useMutation } from '@tanstack/react-query';
import { SearchIcon } from 'lucide-react';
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
        <div className="mx-auto flex h-18 max-w-7xl items-center gap-8 px-6">
          <Link href={HOME} className="text-2xl font-semibold">
            Personal Assistant
          </Link>
          <nav aria-label="Main" className="flex items-center gap-6">
            <PageLinks pages={mainPages} className="text-lg" />
            <span aria-hidden className="h-5 w-px bg-border" />
            <PageLinks
              pages={otherPages}
              className="text-base text-muted-foreground aria-[current]:text-primary"
            />
          </nav>
          <Link
            href="/search"
            aria-label="Search"
            title="Search"
            aria-current={pathname === '/search' ? 'page' : undefined}
            className="ml-auto rounded-md p-1.5 outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-primary/15"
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
            className="text-sm font-medium underline-offset-4 hover:underline aria-[current]:underline"
          >
            Devices
          </Link>
          <Button
            variant="ghost"
            className="hover:bg-primary/15 hover:text-primary"
            disabled={leave.isPending}
            onClick={() => leave.mutate()}
          >
            Sign out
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
