import { useRouter, useSearchParams } from 'next/navigation';
import { defaultSortParams } from '@/hooks/use-sort';

type Param = 'view' | 'project' | 'area' | 'status' | 'due';

/** The tab and filters of a list, which are kept in the address. */
export function useListAddress(path: string) {
  const params = useSearchParams();
  const router = useRouter();

  function change(param: Param, value: string | null) {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(param);
    else next.set(param, value);
    // Each tab opens in its own order.
    if (param === 'view') {
      next.delete(defaultSortParams.sort);
      next.delete(defaultSortParams.direction);
    }
    return next;
  }

  /** The current address with one part changed, or removed by null. */
  function withParam(param: Param, value: string | null) {
    const next = change(param, value);
    return next.size > 0 ? `${path}?${next}` : path;
  }

  return {
    get: (param: Param) => params.get(param),
    withParam,
    set: (param: Param, value: string | null) =>
      router.push(withParam(param, value), { scroll: false }),
  };
}
