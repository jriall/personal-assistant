import type { Area, Project } from '@personal-assistant/api-client';
import { filterOptions, type Option } from '@personal-assistant/shared';
import { FormField } from '@/components/create-dialog';
import { OptionSelect } from '@/components/option-select';

/** Filters a list by one of a fixed set of choices. Null shows everything. */
export function FilterSelect<Value extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: Option<Value | null>[];
  value: Value | null;
  onChange: (value: Value | null) => void;
}) {
  const id = `filter-${name.replaceAll(' ', '-')}`;
  return (
    <FormField id={id} label={`Filter by ${name}`}>
      <OptionSelect
        id={id}
        className="min-w-44 border-border bg-background hover:bg-accent"
        value={value}
        options={options}
        onChange={onChange}
      />
    </FormField>
  );
}

/** Filters a list by the project or area that its items are in. */
export const PlaceFilterSelect = ({
  name,
  items,
  ...props
}: {
  name: 'project' | 'area';
  items: (Project | Area)[];
  value: string | null;
  onChange: (id: string | null) => void;
}) => (
  <FilterSelect name={name} options={filterOptions(name, items)} {...props} />
);
