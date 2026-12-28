'use client';

import { isRefusal, RequestError } from '@personal-assistant/shared';
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Toaster } from '@/components/ui/toast';
import { reportError } from '@/lib/error-reports';

/** Signing in returns to connecting an app, if that is what needs it. */
function toSignInPage() {
  const id = /^\/connect\/([\w-]+)$/.exec(window.location.pathname)?.[1];
  return id ? `/sign-in?connect=${id}` : '/sign-in';
}

function createQueryClient() {
  const onError = (error: Error) => {
    // A full page load also clears everything cached for the old session.
    if (error instanceof RequestError && error.status === 401) {
      window.location.assign(toSignInPage());
    }
    // These errors are shown to the user, so nothing else would report them.
    reportError(error);
  };
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        retry: (count, error) => !isRefusal(error) && count < 2,
      },
    },
  });
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <Toaster>{children}</Toaster>
    </QueryClientProvider>
  );
}
