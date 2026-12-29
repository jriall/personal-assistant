import type { SearchResult } from '@personal-assistant/api-client';
import {
  formatBirthday,
  resultLabels,
  resultStates,
} from '@personal-assistant/shared';
import {
  BookOpenIcon,
  CakeIcon,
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
  birthday: CakeIcon,
};

/** A birthday has no page of its own, so it opens the list that it is in. */
const addressOf = ({ type, id, archivedAt }: SearchResult) =>
  type === 'birthday'
    ? `/birthdays${archivedAt ? '?view=archived' : ''}`
    : `/${type}s/${id}`;

/** Something that was found, which opens when clicked. */
export function SearchResultRow({ result }: { result: SearchResult }) {
  const { type, title, author, project, areas, birthday, excerpt } = result;
  const Icon = icons[type];
  const details = [
    birthday && formatBirthday(birthday),
    author,
    project,
    ...areas,
  ].filter((detail) => detail !== null);
  return (
    <li className="border-b">
      <Link
        href={addressOf(result)}
        className="flex flex-col gap-1 px-2 py-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:gap-4"
      >
        <span className="flex h-6 w-24 shrink-0 items-center gap-2 text-sm text-muted-foreground">
          <Icon aria-hidden className="size-4" />
          {resultLabels[type]}
        </span>
        <span className="flex min-w-0 flex-col gap-1 sm:flex-1">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-0 font-medium break-words">{title}</span>
            {resultStates(result).map(({ label, color }) => (
              <Pill key={label} color={color}>
                {label}
              </Pill>
            ))}
          </span>
          {details.length > 0 && (
            <span className="text-sm text-muted-foreground">
              {details.join(' · ')}
            </span>
          )}
          {excerpt && <span className="text-sm break-words">{excerpt}</span>}
        </span>
      </Link>
    </li>
  );
}
