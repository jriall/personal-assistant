import {
  describeSort,
  sortDirections,
  type Sort,
  type SortChoice,
} from '@personal-assistant/shared';
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

/** Sorts a list that has no headings to click. */
export function SortMenu<Key extends string>({
  choices,
  sort,
  onChange,
}: {
  choices: SortChoice<Key>[];
  sort: Sort<Key>;
  onChange: (sort: Sort<Key>) => void;
}) {
  const current = choices.find(({ sortKey }) => sortKey === sort.sort);
  const direction = sort.direction ?? 'asc';
  const Icon = !current
    ? ArrowUpDownIcon
    : direction === 'asc'
      ? ArrowUpIcon
      : ArrowDownIcon;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={describeSort(choices, sort)}
        render={<Button variant="ghost" size="sm" />}
        className={cn(!current && 'text-muted-foreground')}
      >
        {current?.label ?? 'Sort'}
        <Icon aria-hidden />
      </DropdownMenuTrigger>
      {/* A phone has no room for all of it below the button. */}
      <DropdownMenuContent side="left" align="start">
        <DropdownMenuRadioGroup aria-label="Sort by" value={sort.sort ?? null}>
          <DropdownMenuRadioItem value={null} onClick={() => onChange({})}>
            Default order
          </DropdownMenuRadioItem>
          {choices.map(({ sortKey, label }) => (
            <DropdownMenuRadioItem
              key={sortKey}
              value={sortKey}
              onClick={() => onChange({ sort: sortKey, direction })}
            >
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {current && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup aria-label="Direction" value={direction}>
              {sortDirections.map(({ value, label }) => (
                <DropdownMenuRadioItem
                  key={value}
                  value={value}
                  onClick={() =>
                    onChange({ sort: current.sortKey, direction: value })
                  }
                >
                  {label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
