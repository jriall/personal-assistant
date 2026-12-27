import type { Option } from '@personal-assistant/shared';
import { useSearchParams } from 'next/navigation';
import { replaceParams } from '@/hooks/use-sort';
import { readFilter, writeFilter } from '@/lib/filter-params';

/**
 * A filter that allows several choices, which are kept only in the address
 * under this name. Choosing none shows everything.
 */
export function useFilter<Value extends string>(
  name: string,
  options: Option<Value>[],
  defaults: Value[],
) {
  const params = useSearchParams();

  function change(chosen: Value[]) {
    const next = new URLSearchParams(params);
    next.delete(name);
    for (const value of writeFilter(chosen, options, defaults)) {
      next.append(name, value);
    }
    replaceParams(next);
  }

  const values = readFilter(params.getAll(name), options, defaults);
  return {
    values,
    isDefault: writeFilter(values, options, defaults).length === 0,
    change,
  };
}
