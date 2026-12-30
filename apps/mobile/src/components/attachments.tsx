import type {
  Attachment,
  UploadItemType,
} from '@personal-assistant/api-client';
import { ATTACHMENTS_MAX, formatSize } from '@personal-assistant/shared';
import { useMutation } from '@tanstack/react-query';
import { useNetworkState } from 'expo-network';
import {
  FileIcon,
  FileTextIcon,
  PaperclipIcon,
  Trash2Icon,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Text } from '@/components/ui/text';
import { AddFilesButton, FailedUpload } from '@/components/uploads';
import {
  useAttachmentUploads,
  useDeleteAttachment,
  useOpenAttachment,
} from '@/hooks/use-attachments';
import { pickAttachments } from '@/lib/attachment-files';
import { colors } from '@/lib/theme';
import { showFailure } from '@/lib/toast';
import { cn } from '@/lib/utils';

/** The attachments of an item, which can be opened, added and deleted. */
export function Attachments({
  kind,
  item,
}: {
  kind: UploadItemType;
  item: { id: string; attachments: Attachment[] };
}) {
  const { attachments } = item;
  const { waiting, failed, add, retry, remove } = useAttachmentUploads(
    kind,
    item.id,
  );
  const { open, openingId } = useOpenAttachment();
  const deletion = useDeleteAttachment(kind);
  // Kept while the question fades out, so that its words do not change.
  const [asked, setAsked] = useState<Attachment>();
  const [isAsking, setIsAsking] = useState(false);
  // Unknown for a moment at first.
  const isOffline = useNetworkState().isConnected === false;
  const picking = useMutation({
    mutationFn: pickAttachments,
    onSuccess: add,
    onError: (error) => showFailure({ verb: 'add', item: 'attachment' }, error),
  });

  const count = attachments.length + waiting.length;
  const cannotAdd = isOffline
    ? 'Connect to add attachments'
    : count >= ATTACHMENTS_MAX
      ? `${ATTACHMENTS_MAX} attachments is the most`
      : undefined;

  return (
    <View className={cn('gap-3', count + failed.length > 0 && 'w-full')}>
      {count > 0 && (
        <View className="overflow-hidden rounded-lg border border-border">
          {attachments.map((attachment, index) => {
            const { id, name, mimeType, sizeBytes } = attachment;
            const isOpening = openingId === id;
            const isDeleting = deletion.isPending && deletion.variables === id;
            const cannotDelete = isOffline || deletion.isPending;
            return (
              <Row key={id} isFirst={index === 0}>
                <Pressable
                  role="button"
                  accessibilityLabel={`Open ${name}, ${formatSize(sizeBytes)}`}
                  aria-busy={isOpening}
                  disabled={openingId !== undefined || isDeleting}
                  className="min-h-12 flex-1 flex-row items-center gap-3 pl-3 active:bg-accent"
                  onPress={() => open(attachment)}
                >
                  {isOpening ? <Spinner /> : <TypeIcon mimeType={mimeType} />}
                  <NameAndSize name={name} size={sizeBytes} />
                </Pressable>
                <Pressable
                  role="button"
                  accessibilityLabel={`Delete ${name}`}
                  disabled={cannotDelete}
                  className={cn(
                    'size-12 items-center justify-center active:bg-accent',
                    cannotDelete && 'opacity-50',
                  )}
                  onPress={() => {
                    setAsked(attachment);
                    setIsAsking(true);
                  }}
                >
                  <Trash2Icon size={18} color={colors.mutedForeground} />
                </Pressable>
              </Row>
            );
          })}
          {waiting.map(({ id, file }, index) => (
            <Row key={id} isFirst={attachments.length + index === 0}>
              <View
                accessible
                accessibilityLabel={`Adding ${file.name}`}
                className="min-h-12 flex-1 flex-row items-center gap-3 px-3"
              >
                <Spinner />
                <NameAndSize name={file.name} size={file.size} />
              </View>
            </Row>
          ))}
        </View>
      )}
      {failed.map((upload) => (
        <FailedUpload
          key={upload.id}
          title={`Couldn't add ${upload.file.name}`}
          retryLabel={`Retry ${upload.file.name}`}
          dismissLabel={`Dismiss ${upload.file.name}`}
          error={upload.error}
          onRetry={() => retry(upload)}
          onDismiss={() => remove(upload)}
        />
      ))}
      <AddFilesButton
        icon={PaperclipIcon}
        label={cannotAdd ?? 'Add attachments'}
        disabled={!!cannotAdd || picking.isPending}
        onPress={() => picking.mutate()}
      />
      <ConfirmDialog
        title="Delete this attachment?"
        description={`${asked?.name} will be deleted. This cannot be undone.`}
        confirmLabel="Delete attachment"
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        onConfirm={() => {
          setIsAsking(false);
          if (asked) deletion.mutate(asked.id);
        }}
      />
    </View>
  );
}

const Row = ({
  isFirst,
  children,
}: {
  isFirst: boolean;
  children: ReactNode;
}) => (
  <View
    className={cn(
      'flex-row items-center',
      !isFirst && 'border-t border-border',
    )}
  >
    {children}
  </View>
);

/** As wide as the icon that it replaces, so that the name does not move. */
const Spinner = () => (
  <View className="w-[18px] items-center">
    <ActivityIndicator size={18} color={colors.ring} />
  </View>
);

/** The API can add types that this version does not know. */
const TypeIcon = ({ mimeType }: { mimeType: string }) => {
  const Icon = mimeType === 'application/pdf' ? FileTextIcon : FileIcon;
  return <Icon size={18} color={colors.mutedForeground} />;
};

const NameAndSize = ({ name, size }: { name: string; size?: number }) => (
  <>
    {/* Cut in the middle, so that the ending stays visible. */}
    <Text numberOfLines={1} ellipsizeMode="middle" className="flex-1">
      {name}
    </Text>
    {size !== undefined && (
      <Text className="text-sm text-muted-foreground">{formatSize(size)}</Text>
    )}
  </>
);
