import type { Area, Project } from '@personal-assistant/api-client';
import { filterOptions } from '@personal-assistant/shared';
import { FormField } from '@/components/create-dialog';
import { OptionSelect } from '@/components/option-select';

export const FilterSelect = ({
  name,
  items,
  value,
  onChange,
}: {
  name: 'project' | 'area';
  items: (Project | Area)[];
  value: string | null;
  onChange: (id: string | null) => void;
}) => (
  <FormField id={`filter-${name}`} label={`Filter by ${name}`}>
    <OptionSelect
      id={`filter-${name}`}
      className="min-w-44 border-border bg-background hover:bg-accent"
      value={value}
      options={filterOptions(name, items)}
      onChange={onChange}
    />
  </FormField>
);
