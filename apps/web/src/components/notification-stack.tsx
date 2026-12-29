'use client';

import type { Notification } from '@personal-assistant/api-client';
import { ChevronDownIcon, ChevronUpIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import {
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
export function NotificationStack() {
  const notifications = useNotifications();
  const dismiss = useDismissNotifications();
  const isDismissing = useIsDismissing();
  const [wasExpanded, setIsExpanded] = useState(false);
  const count = notifications.length;
  const isExpanded = wasExpanded && count > 1;
  // Otherwise the next ones to arrive would already be expanded.
  if (wasExpanded && count < 2 && !isDismissing) setIsExpanded(false);
  const keepFocus = useKeepFocus(`${count} ${isExpanded}`);

  if (count === 0) return null;
  const shown = isExpanded ? notifications : notifications.slice(0, 1);
  return (
    <section
      aria-label="Alerts"
      {...keepFocus}
      className="flex flex-col gap-2 outline-none"
    >
      {isExpanded && (
        <div className="flex items-center justify-end gap-2">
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
      )}
      <div>
        <ul className="flex flex-col gap-2">
          {shown.map((notification) => (
            <Card
              key={notification.id}
              notification={notification}
              count={isExpanded ? 1 : count}
              onExpand={() => setIsExpanded(true)}
              onDismiss={() => dismiss.mutate([notification.id])}
            />
          ))}
        </ul>
        {!isExpanded &&
          EDGES.slice(0, count - 1).map((margin) => (
            <div
              key={margin}
              aria-hidden
              className={cn(
                'h-2 rounded-b-xl border border-t-0 bg-card',
                margin,
              )}
            />
          ))}
      </div>
    </section>
  );
}

const Card = ({
  notification: { emoji, text },
  count,
  onExpand,
  onDismiss,
}: {
  notification: Notification;
  /** How many the card stands for. More than one can be expanded. */
  count: number;
  onExpand: () => void;
  onDismiss: () => void;
}) => (
  <li className="relative flex items-center gap-3 rounded-xl border bg-card py-3 pr-3 pl-4">
    <span aria-hidden className="text-xl">
      {emoji}
    </span>
    <p className="min-w-0 flex-1 wrap-anywhere">{text}</p>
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
  </li>
);
