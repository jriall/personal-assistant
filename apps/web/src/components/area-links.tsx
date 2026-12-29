import type { Area } from '@personal-assistant/api-client';
import { ArrowUpRightIcon } from 'lucide-react';
import Link from 'next/link';
import { PlaceLink, placeLinkClass } from '@/components/place-link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/** Opens the area of a book, from a menu if it has several. */
export function AreaLinks({ ids, areas }: { ids: string[]; areas: Area[] }) {
  const chosen = areas
    .filter(({ id }) => ids.includes(id))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (chosen.length < 2) {
    return <PlaceLink kind="areas" id={chosen[0]?.id ?? null} items={areas} />;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Open an area"
        title="Open an area"
        className={placeLinkClass}
      >
        <ArrowUpRightIcon aria-hidden className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {chosen.map(({ id, name }) => (
          <DropdownMenuLinkItem
            key={id}
            render={<Link href={`/areas/${id}`} />}
          >
            {name}
          </DropdownMenuLinkItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
