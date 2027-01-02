'use client';

import type { PlantaConnection } from '@personal-assistant/api-client';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useChange } from '@/hooks/use-change';
import { connectPlanta, getPlanta } from '@/lib/api';

const TEXT: Record<PlantaConnection['status'], string> = {
  connected:
    'Connected. The homepage says each morning how many plant tasks are due.',
  not_connected:
    'Connect the Planta app to see each morning how many plant tasks are due. This needs Planta Premium.',
  rejected: 'Planta no longer accepts the connection. Connect it again.',
};

/** Connects Planta, the app for looking after plants. */
export function PlantaSection() {
  const heading = useRef<HTMLHeadingElement>(null);
  const query = useQuery({ queryKey: ['planta'], queryFn: getPlanta });
  return (
    <section aria-labelledby="planta" className="space-y-3">
      <h2
        id="planta"
        ref={heading}
        tabIndex={-1}
        className="text-xl font-semibold outline-none"
      >
        Planta
      </h2>
      {query.data ? (
        <>
          <p className="text-muted-foreground">{TEXT[query.data.status]}</p>
          {query.data.status !== 'connected' && (
            // The form goes, and the focus with it.
            <ConnectForm onConnected={() => heading.current?.focus()} />
          )}
        </>
      ) : query.error ? (
        <LoadError title="Could not load Planta" queries={[query]} />
      ) : (
        <div role="status" aria-label="Loading Planta">
          <Skeleton className="h-6 max-w-96" />
        </div>
      )}
    </section>
  );
}

function ConnectForm({ onConnected }: { onConnected: () => void }) {
  const [code, setCode] = useState('');
  const connect = useChange(
    { verb: 'connect', item: 'Planta' },
    ['planta'],
    connectPlanta,
  );
  const canSubmit = code.trim() !== '' && !connect.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (canSubmit) connect.mutate(code.trim(), { onSuccess: onConnected });
  }

  return (
    <form onSubmit={submit} className="max-w-96 space-y-2">
      <Label htmlFor="planta-code">Code</Label>
      <div className="flex gap-2">
        <Input
          id="planta-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          aria-describedby="planta-code-help"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={200}
        />
        {/* Disabling it would lose keyboard focus. */}
        <Button type="submit" aria-disabled={!canSubmit}>
          Connect
        </Button>
      </div>
      <p id="planta-code-help" className="text-sm text-muted-foreground">
        Create one on{' '}
        <a
          href="https://getplanta.com/apps/manage"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Planta’s website
        </a>
        . It works once, for 15 minutes.
      </p>
    </form>
  );
}
