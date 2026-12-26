'use client';

import type { Area } from '@personal-assistant/api-client';
import { ArchiveButton } from '@/components/archive-button';
import { TextCell } from '@/components/editable-cells';
import {
  useArchiveOrRestoreArea,
  useUpdateArea,
} from '@/hooks/use-area-mutations';

type Props = { area: Area };

export function AreaNameCell({
  area,
  className,
}: Props & { className?: string }) {
  const save = useUpdateArea(area, 'name');
  return (
    <TextCell
      label="Name"
      value={area.name}
      maxLength={200}
      className={className}
      isSaving={save.isPending}
      onSave={(name, onSuccess) => save.mutate({ name }, { onSuccess })}
    />
  );
}

export const ArchiveAreaButton = ({
  area,
  isIcon,
}: Props & { isIcon?: boolean }) => (
  <ArchiveButton
    name={area.name}
    isArchived={area.archivedAt !== null}
    change={useArchiveOrRestoreArea(area)}
    isIcon={isIcon}
  />
);
