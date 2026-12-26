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
    <header className="border-b">
      <div className="mx-auto flex h-18 max-w-7xl items-center gap-8 px-6">
        <span className="text-2xl font-semibold">Personal Assistant</span>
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
        <span className="ml-auto truncate text-muted-foreground">
          {user.data?.email}
        </span>
        <Button
          variant="outline"
          disabled={leave.isPending}
          onClick={() => leave.mutate()}
        >
          Sign out
        </Button>
      </div>
      <ErrorAlert title="Could not sign out" error={leave.error} />
    </header>
  );
}
