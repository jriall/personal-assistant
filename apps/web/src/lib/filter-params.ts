import type { Option } from '@personal-assistant/shared';

/** Says in the address that a filter with a default was cleared. */
const ALL = 'all';

/**
 * The choices of a filter, from the values its parameter has in the address.
 * None means that it shows everything. Unknown values are ignored.
 */
export function readFilter<Value extends string>(
  params: string[],
  options: Option<Value>[],
  defaults: Value[],
): Value[] {
  if (params.includes(ALL)) return [];
  const chosen = inOrder(params, options);
  return chosen.length > 0 ? chosen : defaults;
}

/** The values to keep in the address, which has none for the default. */
export function writeFilter<Value extends string>(
  chosen: Value[],
  options: Option<Value>[],
  defaults: Value[],
): string[] {
  const isDefault =
    chosen.length === defaults.length &&
    chosen.every((value) => defaults.includes(value));
  if (isDefault) return [];
  return chosen.length > 0 ? inOrder(chosen, options) : [ALL];
}

/** The order of the options, so that the order of choosing does not matter. */
const inOrder = <Value extends string>(
  chosen: string[],
  options: Option<Value>[],
) =>
  options.map(({ value }) => value).filter((value) => chosen.includes(value));
