'use client';

import type { Attachment } from '@personal-assistant/api-client';
import {
  ATTACHMENT_TYPES,
  ATTACHMENTS_MAX,
  formatSize,
  splitName,
} from '@personal-assistant/shared';
import {
  FileIcon,
  FileTextIcon,
  LoaderCircleIcon,
  PaperclipIcon,
  Trash2Icon,
} from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { AddFilesButton } from '@/components/add-files-button';
import { FailedUploads } from '@/components/failed-uploads';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useAttachmentUploads,
  useDeleteAttachment,
} from '@/hooks/use-attachments';
import type { DescribedKind } from '@/hooks/use-description-autosave';
import { attachmentUrl } from '@/lib/api';
import { cn } from '@/lib/utils';

/** The attachments of an item, which can be opened, added and deleted. */
export function Attachments({
  kind,
  item,
}: {
  kind: DescribedKind;
  item: { id: string; attachments: Attachment[] };
}) {
  const { attachments } = item;
  const uploads = useAttachmentUploads(kind, item.id);
  const { waiting, failed } = uploads;
  const deletion = useDeleteAttachment(kind);
  // Kept while the question closes, so that its words do not change.
  const [asked, setAsked] = useState<Attachment>();
  const [isAsking, setIsAsking] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const isFull = attachments.length >= ATTACHMENTS_MAX;
  const isEmpty = attachments.length + waiting.length + failed.length === 0;

  return (
    <section
      aria-label="Attachments"
      className={cn('flex flex-col items-start gap-3', !isEmpty && 'w-full')}
    >
      {attachments.length + waiting.length > 0 && (
        <ul className="w-full divide-y rounded-lg border">
          {attachments.map((attachment) => (
            <li key={attachment.id} className="flex items-center pr-1">
              <a
                href={attachmentUrl(attachment.id)}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${attachment.name}, ${formatSize(attachment.sizeBytes)}`}
                className="group flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:py-3"
              >
                <TypeIcon mimeType={attachment.mimeType} />
                <Name className="underline-offset-4 group-hover:underline">
                  {attachment.name}
                </Name>
                <Size bytes={attachment.sizeBytes} />
              </a>
              <Button
                variant="ghost"
                size="icon"
                data-attachment={attachment.id}
                aria-label={`Delete ${attachment.name}`}
                className="text-muted-foreground"
                onClick={() => {
                  setAsked(attachment);
                  setIsAsking(true);
                }}
              >
                <Trash2Icon />
              </Button>
            </li>
          ))}
          {waiting.map(({ id, file }) => (
            <li
              key={id}
              role="status"
              aria-label={`Adding ${file.name}`}
              className="flex h-9 items-center gap-2 px-3 text-sm text-muted-foreground pointer-coarse:h-11"
            >
              <LoaderCircleIcon className="size-4 shrink-0 animate-spin" />
              <Name>{file.name}</Name>
              <Size bytes={file.size} />
            </li>
          ))}
        </ul>
      )}
      <FailedUploads uploads={uploads} />
      <AddFilesButton
        ref={addButton}
        accept={[...ATTACHMENT_TYPES, '.pdf'].join()}
        disabled={isFull}
        onChoose={uploads.add}
      >
        <PaperclipIcon />
        {isFull
          ? `${ATTACHMENTS_MAX} attachments is the most`
          : 'Add attachments'}
      </AddFilesButton>
      {/* Asks first, because the app cannot bring an attachment back. */}
      <Dialog open={isAsking} onOpenChange={setIsAsking}>
        <DialogContent
          role="alertdialog"
          showCloseButton={false}
          // The button that opened it goes with the attachment.
          finalFocus={() =>
            document.querySelector<HTMLElement>(
              `[data-attachment="${asked?.id}"]`,
            ) ?? addButton.current
          }
        >
          <DialogHeader>
            <DialogTitle>Delete this attachment?</DialogTitle>
            <DialogDescription className="wrap-anywhere">
              {asked?.name} will be deleted. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <Button
              variant="destructive"
              // Disabling it would lose keyboard focus.
              aria-disabled={deletion.isPending}
              onClick={() => {
                if (!asked || deletion.isPending) return;
                deletion.mutate(asked.id, {
                  onSuccess: () => setIsAsking(false),
                });
              }}
            >
              Delete attachment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** The API can add types that this version does not know. */
const TypeIcon = ({ mimeType }: { mimeType: string }) => {
  const Icon = mimeType === 'application/pdf' ? FileTextIcon : FileIcon;
  return <Icon className="size-4 shrink-0 text-muted-foreground" />;
};

/** Cuts a long name in the middle, so that its ending stays visible. */
const Name = ({
  children,
  className,
}: {
  children: string;
  className?: string;
}): ReactNode => {
  const { start, end } = splitName(children);
  return (
    <span title={children} className={cn('flex min-w-0', className)}>
      <span className="truncate whitespace-pre">{start}</span>
      <span className="shrink-0 whitespace-pre">{end}</span>
    </span>
  );
};

const Size = ({ bytes }: { bytes: number }) => (
  <span className="ml-auto shrink-0 pl-2 text-muted-foreground tabular-nums">
    {formatSize(bytes)}
  </span>
);
