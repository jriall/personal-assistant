'use client';

import { useMutation } from '@tanstack/react-query';
import {
  CircleUserRoundIcon,
  LogOutIcon,
  MonitorSmartphoneIcon,
  SearchIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ErrorAlert } from '@/components/error-alert';
import { SEARCH_INPUT_ID } from '@/components/search-page';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { signOut } from '@/lib/api';
import { cn } from '@/lib/utils';

const mainPages = [
  // A recurring task opens from a tab of the tasks.
  {
    path: '/tasks',
    also: '/recurring-tasks',
    href: '/tasks?view=next',
    label: 'Tasks',
  },
  { path: '/notes', href: '/notes', label: 'Notes' },
  { path: '/books', href: '/books', label: 'Books' },
  { path: '/habits', href: '/habits', label: 'Habits' },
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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-1 px-4 pt-2 sm:px-6 wide:h-18 wide:flex-nowrap wide:gap-8 wide:pt-0">
          <Link
            href="/"
            aria-current={pathname === '/' ? 'page' : undefined}
            // The space below lifts this font onto the same line as the links.
            className="mr-auto font-brand text-xl font-extrabold sm:text-2xl wide:mr-0 wide:pb-2"
          >
            Personal Assistant
          </Link>
          <nav
            aria-label="Main"
            // A line of its own, unless there is room beside the name.
            className="order-last flex w-full items-center justify-between gap-1.5 overflow-x-auto sm:justify-start sm:gap-6 wide:order-none wide:w-auto wide:overflow-visible"
          >
            <PageLinks
              pages={mainPages}
              className="text-[0.8rem] min-[25rem]:text-sm sm:text-lg"
            />
            <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
            <PageLinks
              pages={otherPages}
              className="text-[0.8rem] text-muted-foreground aria-[current]:text-primary min-[25rem]:text-sm sm:text-base"
            />
          </nav>
          <Link
            href="/search"
            aria-label="Search"
            title="Search"
            aria-current={pathname === '/search' ? 'page' : undefined}
            className={cn(iconButton, 'wide:ml-auto')}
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
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Account"
              title="Account"
              className={cn(iconButton, 'wide:-ml-7')}
            >
              <CircleUserRoundIcon aria-hidden className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLinkItem
                render={<Link href="/devices" />}
                aria-current={pathname === '/devices' ? 'page' : undefined}
              >
                <MonitorSmartphoneIcon aria-hidden />
                Devices
              </DropdownMenuLinkItem>
              <DropdownMenuItem
                disabled={leave.isPending}
                onClick={() => leave.mutate()}
              >
                <LogOutIcon aria-hidden />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <ErrorAlert title="Could not sign out" error={leave.error} />
    </header>
  );
}

const iconButton =
  'flex size-11 cursor-pointer items-center justify-center rounded-md outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-primary/15 aria-[current]:bg-primary/15 wide:size-9';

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
        'py-3 underline-offset-4 hover:underline aria-[current]:underline',
        className,
      )}
    >
      {label}
    </Link>
  ));
}
