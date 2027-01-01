import type { Area, Project } from '@personal-assistant/api-client';
import { nameOf } from '@personal-assistant/shared';
import { ArrowUpRightIcon } from 'lucide-react';
import Link from 'next/link';

export const placeLinkClass =
  'ml-2 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:-my-1.5 pointer-coarse:size-11 max-sm:pointer-coarse:h-9';

/** Opens the project or area beside it, whose own button changes it instead. */
export function PlaceLink({
  kind,
  id,
  items,
}: {
  kind: 'projects' | 'areas';
  id: string | null;
  items: (Project | Area)[];
}) {
  const name = nameOf(items, id);
  if (!id || name === null) return null;
  return (
    <Link
      href={`/${kind}/${id}`}
      aria-label={`Open ${name}`}
      title={`Open ${name}`}
      className={placeLinkClass}
    >
      <ArrowUpRightIcon aria-hidden className="size-4" />
    </Link>
  );
}
