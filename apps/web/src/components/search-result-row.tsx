import type { SearchResult } from '@personal-assistant/api-client';
import { resultLabels, resultStates } from '@personal-assistant/shared';
import {
  BookOpenIcon,
  FolderIcon,
  LayersIcon,
  ListTodoIcon,
  StickyNoteIcon,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Pill } from '@/components/pill';

const icons: Record<SearchResult['type'], LucideIcon> = {
  task: ListTodoIcon,
  project: FolderIcon,
  area: LayersIcon,
  book: BookOpenIcon,
  note: StickyNoteIcon,
};

/** Something that was found, which opens when clicked. */
export function SearchResultRow({ result }: { result: SearchResult }) {
  const { type, id, title, author, project, areas, excerpt } = result;
  const Icon = icons[type];
  const places = [author, project, ...areas].filter((name) => name !== null);
  return (
    <li className="border-b">
      <Link
        href={`/${type}s/${id}`}
        className="flex gap-4 px-2 py-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex h-6 w-24 shrink-0 items-center gap-2 text-sm text-muted-foreground">
          <Icon aria-hidden className="size-4" />
          {resultLabels[type]}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-0 font-medium break-words">{title}</span>
            {resultStates(result).map(({ label, color }) => (
              <Pill key={label} color={color}>
                {label}
              </Pill>
            ))}
          </span>
          {places.length > 0 && (
            <span className="text-sm text-muted-foreground">
              {places.join(' · ')}
            </span>
          )}
          {excerpt && <span className="text-sm break-words">{excerpt}</span>}
        </span>
      </Link>
    </li>
  );
}
