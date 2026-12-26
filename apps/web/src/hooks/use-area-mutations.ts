import type { Area, UpdateArea } from '@personal-assistant/api-client';
import { useChange } from '@/hooks/use-change';
import { archiveArea, createArea, restoreArea, updateArea } from '@/lib/api';

export const useCreateArea = () =>
  useChange({ verb: 'create', item: 'area' }, ['areas'], createArea);

/** `property` names what is being changed, for the toast. */
export const useUpdateArea = (area: Area, property: string) =>
  useChange(
    { verb: 'update', item: 'area', property },
    // Projects and tasks can be sorted by the name of their area.
    ['areas', 'projects', 'tasks'],
    (body: UpdateArea) => updateArea(area.id, body),
  );

/** Archives an active area, or restores an archived one. */
export function useArchiveOrRestoreArea(area: Area) {
  const isActive = area.archivedAt === null;
  return useChange(
    { verb: isActive ? 'archive' : 'restore', item: 'area' },
    ['areas'],
    () => (isActive ? archiveArea : restoreArea)(area.id),
  );
}
