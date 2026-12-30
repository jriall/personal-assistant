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
  PaperclipIcon,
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

/** Something that was found, which opens when clicked. */
export function SearchResultRow({ result }: { result: SearchResult }) {
  const { type, id, title, author, project, areas, birthday, excerpt } = result;
  const { attachmentNames } = result;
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
        href={`/${type}s/${id}`}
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
          {attachmentNames.map((name, index) => (
            <span key={index} className="flex items-center gap-2 text-sm">
              <PaperclipIcon
                role="img"
                aria-label="Attachment"
                className="size-4 shrink-0 text-muted-foreground"
              />
              <span className="min-w-0 wrap-anywhere">{name}</span>
            </span>
          ))}
        </span>
      </Link>
    </li>
  );
}
