import type { Area, Project } from '@personal-assistant/api-client';
import { OptionSelect } from '@/components/option-select';

/** Archived items can be chosen too, because they still have tasks in them. */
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
  <OptionSelect
    aria-label={`Filter by ${name}`}
    className="min-w-40"
    value={value}
    options={[
      { value: null, label: `All ${name}s` },
      ...items
        .toSorted(
          (a, b) =>
            Number(a.archivedAt !== null) - Number(b.archivedAt !== null),
        )
        .map((item) => ({
          value: item.id,
          label: item.archivedAt ? `${item.name} (archived)` : item.name,
        })),
    ]}
    onChange={onChange}
  />
);
