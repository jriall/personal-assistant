import type { Area } from '@personal-assistant/api-client';
import { AreaSuggestions, findSuggestedArea } from '@personal-assistant/shared';
import { useEffect, useState } from 'react';
import { suggestArea } from '@/lib/api';

/** The area that suits a new task, while one is wanted and there is one. */
export function useAreaSuggestion({
  taskId,
  title,
  areas,
  isWanted,
}: {
  /** The ID that the task will be created with. */
  taskId: string;
  title: string;
  areas: Area[];
  /** False once a project or area has been chosen, or without a connection. */
  isWanted: boolean;
}): Area | undefined {
  const [areaId, setAreaId] = useState<string | null>(null);
  // Not a query, because its key would keep the title.
  const [suggestions] = useState(
    () =>
      new AreaSuggestions({
        ask: (asked) => suggestArea({ taskId, title: asked }),
        onChange: setAreaId,
      }),
  );
  useEffect(
    () => suggestions.update(title, isWanted),
    [suggestions, title, isWanted],
  );
  useEffect(() => () => suggestions.stop(), [suggestions]);
  return isWanted ? findSuggestedArea(areas, areaId) : undefined;
}
