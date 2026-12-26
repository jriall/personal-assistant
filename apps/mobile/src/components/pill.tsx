import type { PillColor } from '@personal-assistant/shared';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// Written out in full, because Tailwind only finds complete class names.
const colors: Record<PillColor, string> = {
  'blue-grey': 'bg-pill-blue-grey/16 text-pill-blue-grey',
  ochre: 'bg-pill-ochre-tint text-pill-ochre',
  purple: 'bg-pill-purple/16 text-pill-purple',
  teal: 'bg-pill-teal/16 text-pill-teal',
  stone: 'bg-pill-stone/16 text-pill-stone',
  blue: 'bg-pill-blue/16 text-pill-blue',
  green: 'bg-pill-green/16 text-pill-green',
  grey: 'bg-pill-grey-tint text-pill-grey',
  red: 'bg-pill-red/16 text-pill-red',
  amber: 'bg-pill-amber/16 text-pill-amber',
  sage: 'bg-pill-sage/16 text-pill-sage',
};

/** A coloured label. The colour only repeats what the words say. */
export const Pill = ({ color, label }: { color: PillColor; label: string }) => (
  <Text
    className={cn(
      'rounded-full px-2 py-0.5 text-xs font-medium',
      colors[color],
    )}
  >
    {label}
  </Text>
);
