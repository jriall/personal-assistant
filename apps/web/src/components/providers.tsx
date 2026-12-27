'use client';

import {
  isRefusal,
  isUnexpected,
  RequestError,
} from '@personal-assistant/shared';
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Toaster } from '@/components/ui/toast';
import { reportError } from '@/lib/error-reports';

function createQueryClient() {
  const onError = (error: Error) => {
    // A full page load also clears everything cached for the old session.
    if (error instanceof RequestError && error.status === 401) {
      window.location.assign('/sign-in');
    }
    // These errors are shown to the user, so nothing else would report them.
    if (isUnexpected(error)) reportError(error);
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
