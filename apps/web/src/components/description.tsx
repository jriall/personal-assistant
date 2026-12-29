'use client';

import dynamic from 'next/dynamic';
import type { Image } from '@personal-assistant/api-client';
import { ErrorAlert } from '@/components/error-alert';
import { Images } from '@/components/images';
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
    <Button variant="secondary" onClick={() => window.location.reload()}>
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

/** An item's images, then its description, which can be edited and saves itself. */
export const Description = (props: {
  kind: DescribedKind;
  item: DescribedItem & { images: Image[] };
}) => (
  // Wider lines would be hard to read.
  <div className="flex max-w-2xl flex-col gap-6">
    <Images key={props.item.id} {...props} />
    <DescriptionEditor key={`${props.item.id} text`} {...props} />
  </div>
);
