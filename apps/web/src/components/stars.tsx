import { cn } from '@/lib/utils';

/** A rating out of five. Ochre everywhere, which the owner chose. */
export const Stars = ({
  count,
  label,
  className,
}: {
  count: number;
  /** For screen readers, unless what it is in says it already. */
  label?: string;
  className?: string;
}) => (
  <span
    {...(label
      ? { role: 'img', 'aria-label': label }
      : { 'aria-hidden': true })}
    className={cn('whitespace-nowrap text-primary', className)}
  >
    {'★'.repeat(count)}
    <span className="text-star-empty">{'★'.repeat(5 - count)}</span>
  </span>
);
