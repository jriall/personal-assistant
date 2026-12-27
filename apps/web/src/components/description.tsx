'use client';

import dynamic from 'next/dynamic';
import { ErrorAlert } from '@/components/error-alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type {
  DescribedItem,
  DescribedKind,
} from '@/hooks/use-description-autosave';

const Loading = () => (
  <div role="status" aria-label="Loading description">
    <Skeleton className="h-24" />
  </div>
);

/** Keeps the rest of the page when the editor cannot be downloaded. */
const CouldNotLoad = () => (
  <div className="flex flex-col items-start gap-3">
    <ErrorAlert
      title="Could not load the description"
      error={new Error('Check your connection, then reload the page.')}
    />
    <Button variant="outline" onClick={() => window.location.reload()}>
      Reload
    </Button>
  </div>
);

// The editor is large and only works in a browser.
const DescriptionEditor = dynamic(
  () =>
    import('@/components/description-editor').catch(() => ({
      default: CouldNotLoad,
    })),
  { ssr: false, loading: Loading },
);

/** The description of a task or book, which can be edited and saves itself. */
export const Description = (props: {
  kind: DescribedKind;
  item: DescribedItem;
}) => <DescriptionEditor key={props.item.id} {...props} />;
