'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ErrorAlert } from '@/components/error-alert';
import { Button } from '@/components/ui/button';
import { getCurrentUser, signOut } from '@/lib/api';

export function Header() {
  const user = useQuery({ queryKey: ['me'], queryFn: getCurrentUser });
  const leave = useMutation({
    mutationFn: signOut,
    onSuccess: () => window.location.assign('/sign-in'),
  });
  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Tasks</h1>
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm text-muted-foreground">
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
      </div>
      <ErrorAlert title="Could not sign out" error={leave.error} />
    </header>
  );
}
