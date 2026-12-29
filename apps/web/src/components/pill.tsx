import type { PillColor } from '@personal-assistant/shared';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Written out in full, because Tailwind only finds complete class names.
const colors: Record<PillColor, string> = {
  'blue-grey': 'text-pill-blue-grey',
  ochre: 'bg-pill-ochre-tint text-pill-ochre',
  purple: 'text-pill-purple',
  teal: 'text-pill-teal',
  stone: 'text-pill-stone',
  blue: 'text-pill-blue',
  green: 'text-pill-green',
  grey: 'bg-pill-grey-tint text-pill-grey',
  red: 'text-pill-red',
  amber: 'text-pill-amber',
  sage: 'text-pill-sage',
};

/** A coloured label. The colour only repeats what the words say. */
export const Pill = ({
  color,
  children,
}: {
  color: PillColor;
  children: ReactNode;
}) => (
  <span
    className={cn(
      'inline-block rounded-full bg-[color-mix(in_srgb,currentColor_16%,var(--card))] px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors',
      colors[color],
    )}
  >
    {children}
  </span>
);
