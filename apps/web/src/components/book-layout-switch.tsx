import type { BookLayout } from '@personal-assistant/shared';
import { LayoutGridIcon, ListIcon, type LucideIcon } from 'lucide-react';

const layouts: { value: BookLayout; label: string; icon: LucideIcon }[] = [
  { value: 'list', label: 'List', icon: ListIcon },
  { value: 'covers', label: 'Covers', icon: LayoutGridIcon },
];

/** Changes between a list of books and a grid of their covers. */
export const BookLayoutSwitch = ({
  value,
  onChange,
}: {
  value: BookLayout;
  onChange: (layout: BookLayout) => void;
}) => (
  <div
    role="group"
    aria-label="Show as"
    className="flex gap-0.5 justify-self-end rounded-lg border p-0.5 max-wide:order-1"
  >
    {layouts.map(({ value: layout, label, icon: Icon }) => (
      <button
        key={layout}
        type="button"
        aria-label={label}
        title={label}
        aria-pressed={layout === value}
        className="grid h-7 w-8 place-items-center rounded-md text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-secondary aria-pressed:text-foreground pointer-coarse:size-11"
        onClick={() => onChange(layout)}
      >
        <Icon className="size-4.25" />
      </button>
    ))}
  </div>
);
