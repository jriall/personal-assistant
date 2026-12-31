import type { Metadata } from 'next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Personal Assistant' };

const messages = new Map([
  ['not-allowed', 'That Google account is not allowed to use this app.'],
  ['failed', 'Google sign-in was cancelled or expired. Please try again.'],
  ['unavailable', 'Google sign-in is unavailable. Please try again later.'],
]);

export default async function SignIn({ searchParams }: PageProps<'/sign-in'>) {
  const { error, connect } = await searchParams;
  const message = typeof error === 'string' ? messages.get(error) : undefined;
  // The API checks this, and returns to connecting the app after signing in.
  const query =
    typeof connect === 'string'
      ? `?${new URLSearchParams({ connect }).toString()}`
      : '';
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="font-brand text-3xl font-extrabold">
          Personal Assistant
        </h1>
        <p className="text-sm text-muted-foreground">Sign in to continue.</p>
      </div>
      {message && (
        <Alert variant="destructive">
          <AlertTitle>Could not sign in</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
      {/* A plain link, because the API redirects the browser to Google. */}
      <a
        href={`/api/auth/google${query}`}
        className={buttonVariants({ size: 'lg' })}
      >
        Sign in with Google
      </a>
    </main>
  );
}
