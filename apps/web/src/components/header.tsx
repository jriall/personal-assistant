'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ErrorAlert } from '@/components/error-alert';
import { Button } from '@/components/ui/button';
import { getCurrentUser, signOut } from '@/lib/api';

const pages = [
  { href: '/tasks', label: 'Tasks' },
  { href: '/projects', label: 'Projects' },
  { href: '/areas', label: 'Areas' },
];

export function Header() {
  const pathname = usePathname();
  const user = useQuery({ queryKey: ['me'], queryFn: getCurrentUser });
  const leave = useMutation({
    mutationFn: signOut,
    onSuccess: () => window.location.assign('/sign-in'),
  });
  return (
    // Dark ochre outlines would be too faint on black.
    <header className="[--ring:var(--primary)]">
      <div className="bg-top-bar text-primary">
        <div className="mx-auto flex h-18 max-w-7xl items-center gap-8 px-6">
          <Link href="/tasks" className="text-2xl font-semibold">
            Personal Assistant
          </Link>
          <nav aria-label="Main" className="flex gap-6">
            {pages.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={
                  pathname === href
                    ? 'page'
                    : // On the page of one item from the list.
                      pathname.startsWith(`${href}/`) || undefined
                }
                className="text-lg underline-offset-4 hover:underline aria-[current]:underline"
              >
                {label}
              </Link>
            ))}
          </nav>
          <span className="ml-auto truncate text-top-bar-foreground">
            {user.data?.email}
          </span>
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
