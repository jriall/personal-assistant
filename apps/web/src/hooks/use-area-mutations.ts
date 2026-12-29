import type { Area, UpdateArea } from '@personal-assistant/api-client';
import { useArchiveOrRestore, useChange } from '@/hooks/use-change';
import { archiveArea, createArea, restoreArea, updateArea } from '@/lib/api';
import { addRepeatsToToast } from '@/lib/active-repeats';

export const useCreateArea = () =>
  useChange({ verb: 'create', item: 'area' }, ['areas'], createArea);

/** `property` names what is being changed, for the toast. */
export const useUpdateArea = (area: Area, property: string) =>
  useChange(
    { verb: 'update', item: 'area', property },
    // Everything in an area shows its name, or can be sorted by it.
    ['areas', 'projects', 'tasks', 'books', 'notes'],
    (body: UpdateArea) => updateArea(area.id, body),
  );

export const useArchiveOrRestoreArea = (area: Area) =>
  useArchiveOrRestore(
    'area',
    area,
    ['areas'],
    { archive: archiveArea, restore: restoreArea },
    {
      followUp: (toastId) =>
        addRepeatsToToast(toastId, ({ areaId }) => areaId === area.id),
    },
  );
