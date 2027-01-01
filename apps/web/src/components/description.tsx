'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { Attachment, Image } from '@personal-assistant/api-client';
import { Attachments } from '@/components/attachments';
import { ErrorAlert } from '@/components/error-alert';
import { Images } from '@/components/images';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type {
  DescribedItem,
  DescribedKind,
} from '@/hooks/use-description-autosave';

const Loading = ({ className = 'h-24' }) => (
  <div role="status" aria-label="Loading description">
    <Skeleton className={className} />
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
  { ssr: false, loading: () => <Loading /> },
);

const FormEditor = dynamic(
  () =>
    import('@/components/description-editor').then(
      (editors) => editors.FormEditor,
      () => CouldNotLoad,
    ),
  {
    ssr: false,
    // As high as the empty editor, so that the form does not move.
    loading: () => <Loading className="h-24 sm:h-16" />,
  },
);

/**
 * An item's images and attachments, then its description, which can be edited
 * and saves itself.
 */
export const Description = (props: {
  kind: DescribedKind;
  item: DescribedItem & { images: Image[]; attachments: Attachment[] };
}) => (
  // Wider lines would be hard to read.
  <div className="flex max-w-2xl flex-col gap-6">
    {/* While both are empty, their buttons share a line. */}
    <div className="flex flex-wrap gap-x-6 gap-y-4">
      <Images key={`${props.item.id} images`} {...props} />
      <Attachments key={`${props.item.id} attachments`} {...props} />
    </div>
    <DescriptionEditor key={`${props.item.id} text`} {...props} />
  </div>
);

/** The description in a form that saves with a button, as Markdown. */
export function DescriptionField({
  value,
  onChange,
}: {
  value: string;
  onChange: (markdown: string) => void;
}) {
  // The editor keeps its own text, so a change elsewhere, such as discarding
  // what was typed, starts a new one.
  const [shown, setShown] = useState({ markdown: value, version: 0 });
  if (value !== shown.markdown) {
    setShown({ markdown: value, version: shown.version + 1 });
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {/* Not a label, which cannot name an editor. It names itself. */}
      <span aria-hidden className="text-sm leading-none font-medium">
        Description
      </span>
      <FormEditor
        key={shown.version}
        markdown={shown.markdown}
        onChange={(markdown) => {
          setShown((current) => ({ ...current, markdown }));
          onChange(markdown);
        }}
      />
    </div>
  );
}
