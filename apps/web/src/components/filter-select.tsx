import type { Area, Project } from '@personal-assistant/api-client';
import { filterOptions, type Option } from '@personal-assistant/shared';
import { FormField } from '@/components/create-dialog';
import { MultiSelect, OptionSelect } from '@/components/option-select';
import type { CountItems } from '@/hooks/use-filter-counts';

const trigger =
  'w-full border-border bg-background hover:bg-accent sm:w-fit sm:min-w-44';

const filterId = (name: string) => `filter-${name.replaceAll(' ', '-')}`;

/** Filters a list by one of a fixed set of choices. Null shows everything. */
export function FilterSelect<Value extends string>({
  name,
  options,
  count,
  value,
  onChange,
}: {
  name: string;
  options: Option<Value | null>[];
  count?: CountItems<Value | null>;
  value: Value | null;
  onChange: (value: Value | null) => void;
}) {
  const id = filterId(name);
  return (
    <FormField id={id} label={`Filter by ${name}`}>
      <OptionSelect
        id={id}
        className={trigger}
        value={value}
        options={options}
        count={count}
        onChange={onChange}
      />
    </FormField>
  );
}

/** Filters a list by any number of choices. None shows everything. */
export function MultiFilterSelect<Value extends string>({
  name,
  all,
  options,
  values,
  onChange,
}: {
  name: string;
  /** Shown when nothing is left out, such as "All statuses". */
  all: string;
  options: Option<Value>[];
  values: Value[];
  onChange: (values: Value[]) => void;
}) {
  const id = filterId(name);
  return (
    <FormField id={id} label={`Filter by ${name}`}>
      <MultiSelect
        id={id}
        className={trigger}
        values={values}
        options={options}
        summarise={(chosen) =>
          chosen.length === 0 || chosen.length === options.length
            ? all
            : chosen.map(({ label }) => label).join(', ')
        }
        onChange={onChange}
      />
    </FormField>
  );
}

/** Filters a list by the project or area that its items are in. */
export const PlaceFilterSelect = ({
  name,
  items,
  hasNone,
  ...props
}: {
  name: 'project' | 'area';
  items: (Project | Area)[];
  /** Whether to offer what is not in any project or area. */
  hasNone?: boolean;
  count?: CountItems<string | null>;
  value: string | null;
  onChange: (id: string | null) => void;
}) => (
  <FilterSelect
    name={name}
    options={filterOptions(name, items, { hasNone })}
    {...props}
  />
);
