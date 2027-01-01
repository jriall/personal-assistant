import type { Option } from '@personal-assistant/shared';
import { cn } from '@/lib/utils';

/** A few choices side by side, of which one is always chosen. */
export const Segmented = <Value extends string | number>({
  label,
  value,
  options,
  className,
  onChange,
}: {
  label: string;
  value: Value;
  options: Option<Value>[];
  className?: string;
  onChange: (value: Value) => void;
}) => (
  <div
    role="group"
    aria-label={label}
    className={cn(
      'grid auto-cols-fr grid-flow-col gap-1 rounded-xl border bg-background p-1',
      className,
    )}
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        className="h-8 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-secondary aria-pressed:text-foreground pointer-coarse:h-11"
        onClick={() => onChange(option.value)}
      >
        {option.label}
      </button>
    ))}
  </div>
);
