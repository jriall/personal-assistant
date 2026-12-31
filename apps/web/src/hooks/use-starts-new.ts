import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NEW_TASK_PARAM } from '@/lib/new-task-address';

/** Whether the page was opened from its address to add a task. */
export function useStartsNew() {
  const params = useSearchParams();
  const isInAddress = params.has(NEW_TASK_PARAM);
  // Remembered, because the form only opens once its choices have loaded.
  const [startsNew] = useState(isInAddress);

  // Otherwise the form would open again after reloading or going back, and the
  // links to the other tabs would include it.
  useEffect(() => {
    if (!isInAddress) return;
    const next = new URLSearchParams(params);
    next.delete(NEW_TASK_PARAM);
    window.history.replaceState(
      null,
      '',
      next.size > 0 ? `?${next}` : window.location.pathname,
    );
  }, [isInAddress, params]);

  return startsNew;
}
