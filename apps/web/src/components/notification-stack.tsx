'use client';

import type {
  Notification,
  NotificationItem,
} from '@personal-assistant/api-client';
import { ChevronDownIcon, ChevronUpIcon, XIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Collapse } from '@/components/collapse';
import { Button } from '@/components/ui/button';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { useLeaving } from '@/hooks/use-leaving';
import {
  useAddNotificationTask,
  useDismissNotifications,
  useIsDismissing,
  useNotifications,
} from '@/hooks/use-notifications';
import { cn } from '@/lib/utils';

/** The edges of the cards behind the first, the nearest first. */
const EDGES = ['mx-2', 'mx-4'];

/**
 * Notifications, as a stack of cards that expands to show them all. Called
 * "Alerts", because the messages about changes already use "Notifications".
 */
export function NotificationStack({ className }: { className?: string }) {
  const loaded = useNotifications();
  const notifications = loaded ?? [];
  const dismiss = useDismissNotifications();
  const addTask = useAddNotificationTask();
  const isDismissing = useIsDismissing();
  const [wasExpanded, setIsExpanded] = useState(false);
  const count = notifications.length;
  const isExpanded = wasExpanded && count > 1;
  // Otherwise the next ones to arrive would already be expanded.
  if (wasExpanded && count < 2 && !isDismissing) setIsExpanded(false);
  const { rows, remove } = useLeaving(
    isExpanded ? notifications : notifications.slice(0, 1),
  );
  const keepFocus = useKeepFocus(`${count} ${isExpanded} ${rows.length}`);

  // Otherwise the page would move down as it opens.
  if (!loaded) return null;
  return (
    <Collapse isOpen={count > 0}>
      <section
        aria-label="Alerts"
        {...keepFocus}
        className={cn('outline-none', className)}
      >
        <Collapse isOpen={isExpanded}>
          <div className="flex items-center justify-end gap-2 pb-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => dismiss.mutate(notifications.map(({ id }) => id))}
            >
              Dismiss all
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-expanded
              onClick={() => setIsExpanded(false)}
            >
              Show less
              <ChevronUpIcon aria-hidden />
            </Button>
          </div>
        </Collapse>
        <ul>
          {rows.map(({ item, isOpen, isNew }, index) => (
            <li key={item.id}>
              <Collapse
                isOpen={isOpen}
                isNew={isNew}
                onClosed={() => remove(item.id)}
              >
                {/* The space above goes as the card before it closes. */}
                <div
                  className={cn(
                    'transition-[padding] duration-200 ease-out',
                    rows.slice(0, index).some((row) => row.isOpen) && 'pt-2',
                  )}
                >
                  <Card
                    notification={item}
                    count={isExpanded ? 1 : count}
                    onExpand={() => setIsExpanded(true)}
                    onAddTask={() => addTask.mutate([item.id])}
                    onDismiss={() => dismiss.mutate([item.id])}
                  />
                </div>
              </Collapse>
            </li>
          ))}
        </ul>
        {EDGES.map((margin, index) => (
          <Collapse key={margin} isOpen={!isExpanded && count > index + 1}>
            <div
              aria-hidden
              className={cn(
                'h-2 rounded-b-xl border border-t-0 bg-card',
                margin,
              )}
            />
          </Collapse>
        ))}
      </section>
    </Collapse>
  );
}

/** The page of an item, such as `/birthdays/…`. */
const toAddress = ({ type, id }: NotificationItem) =>
  `/${type.replaceAll('_', '-')}s/${id}`;

const Card = ({
  notification: { emoji, text, item, taskTitle },
  count,
  onExpand,
  onAddTask,
  onDismiss,
}: {
  notification: Notification;
  /** How many the card stands for. More than one can be expanded. */
  count: number;
  onExpand: () => void;
  onAddTask: () => void;
  onDismiss: () => void;
}) => (
  <div className="relative flex items-center gap-3 rounded-xl border bg-card py-3 pr-3 pl-4">
    <span aria-hidden className="text-xl">
      {emoji}
    </span>
    <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
      <p className="min-w-0 wrap-anywhere sm:flex-1">
        {item && count === 1 ? (
          <Link
            href={toAddress(item)}
            // Covers the whole card, as the button that expands it does.
            className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {text}
          </Link>
        ) : (
          text
        )}
      </p>
      {taskTitle && (
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Add task: ${taskTitle}`}
          title={taskTitle}
          // Above what covers the card.
          className="relative z-1"
          onClick={onAddTask}
        >
          Add task
        </Button>
      )}
    </div>
    {count > 1 && (
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Show all ${count}`}
        aria-expanded={false}
        // Covers the whole card, so that it can be clicked anywhere.
        className="static after:absolute after:inset-0 after:rounded-xl"
        onClick={onExpand}
      >
        {count}
        <ChevronDownIcon aria-hidden />
      </Button>
    )}
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Dismiss: ${text}`}
      title="Dismiss"
      className="relative text-muted-foreground pointer-coarse:-my-2 pointer-coarse:-mr-2 pointer-coarse:size-11"
      onClick={onDismiss}
    >
      <XIcon aria-hidden />
    </Button>
  </div>
);
