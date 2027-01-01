'use client';

import { ArrowLeftIcon, PlusIcon } from 'lucide-react';
import {
  createContext,
  use,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/** Makes a + button quieter, on a page that can have several. */
export const InSection = createContext(false);

/** Whether the form is a whole screen on a phone, as in the Android app. */
const FillsPhone = createContext(false);

/** A + button that opens a form. The form starts afresh each time. */
export function CreateDialog({
  title,
  startsOpen = false,
  fillsPhone = false,
  children,
}: {
  title: string;
  startsOpen?: boolean;
  /** Is a whole screen on a phone, for the form of an item with properties. */
  fillsPhone?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const isInSection = use(InSection);
  const [open, setOpen] = useState(startsOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant={isInSection ? 'secondary' : 'default'}
            className={
              isInSection ? 'size-9 pointer-coarse:size-11' : 'size-11'
            }
            aria-label={title}
            title={title}
          />
        }
      >
        <PlusIcon className={isInSection ? 'size-5' : 'size-6'} />
      </DialogTrigger>
      <DialogContent
        className={cn(
          'sm:max-w-lg',
          fillsPhone &&
            'max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:translate-none max-sm:content-start max-sm:gap-0 max-sm:rounded-none max-sm:bg-background max-sm:p-0 max-sm:ring-0 max-sm:*:data-[slot=dialog-close]:hidden',
        )}
      >
        <DialogHeader
          className={cn(
            fillsPhone &&
              'max-sm:sticky max-sm:top-0 max-sm:z-10 max-sm:flex-row max-sm:items-center max-sm:gap-5 max-sm:bg-top-bar max-sm:px-1.5 max-sm:py-1',
          )}
        >
          {fillsPhone && (
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Back"
                  className="text-primary sm:hidden"
                />
              }
            >
              <ArrowLeftIcon className="size-6" />
            </DialogClose>
          )}
          <DialogTitle
            className={cn(fillsPhone && 'max-sm:text-xl max-sm:text-primary')}
          >
            {title}
          </DialogTitle>
        </DialogHeader>
        <FillsPhone value={fillsPhone}>
          {children(() => setOpen(false))}
        </FillsPhone>
      </DialogContent>
    </Dialog>
  );
}

export function CreateForm({
  submitLabel = 'Create',
  canSubmit,
  onSubmit,
  children,
}: {
  submitLabel?: string;
  canSubmit: boolean;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const fillsPhone = use(FillsPhone);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (canSubmit) onSubmit();
  }
  return (
    <form
      onSubmit={submit}
      className={cn(
        'flex flex-col gap-4',
        fillsPhone && 'max-sm:gap-6 max-sm:p-4',
      )}
    >
      {children}
      <DialogFooter
        className={cn(
          fillsPhone &&
            'max-sm:m-0 max-sm:border-0 max-sm:bg-transparent max-sm:p-0',
        )}
      >
        <Button
          type="submit"
          disabled={!canSubmit}
          className={cn(
            fillsPhone &&
              'max-sm:h-12! max-sm:rounded-lg! max-sm:border-y-0! max-sm:text-base',
          )}
        >
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Whether fields are rows on a phone, instead of boxes with a label above. */
const AreRows = createContext(false);

/**
 * The properties in a form that fills a phone. There they are rows without
 * boxes, as on the page of an item and in the Android app. On wider screens
 * they are boxes, so give `children` the columns that they need from `sm`.
 */
export const FormProperties = ({ children }: { children: ReactNode }) => (
  <AreRows value>
    <div
      data-slot="form-properties"
      className="flex flex-col gap-4 max-sm:gap-0"
    >
      {children}
    </div>
  </AreRows>
);

// A box, its icon and its colours would only repeat that the value can be
// tapped, and a row is less high than the other fields, as on an item's page.
const rowClass = cn(
  'max-sm:grid max-sm:min-h-9 max-sm:grid-cols-[6rem_minmax(0,1fr)] max-sm:items-center max-sm:gap-x-4 max-sm:gap-y-1 max-sm:text-base max-sm:[&>p]:col-start-2',
  'max-sm:[&>label]:py-1 max-sm:[&>label]:text-base max-sm:[&>label]:leading-6 max-sm:[&>label]:font-normal max-sm:[&>label]:text-muted-foreground',
  'max-sm:[&_input]:h-9!',
  'max-sm:[&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:h-9! max-sm:[&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:border-transparent! max-sm:[&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:bg-transparent! max-sm:[&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:px-0! max-sm:[&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:text-base max-sm:[&_:is([data-slot=select-trigger],[data-slot=popover-trigger])>svg]:hidden',
);

export const FormField = ({
  id,
  label,
  action,
  className,
  children,
}: {
  id: string;
  label: string;
  /** A button beside the label, which comes after the field for the keyboard. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <div
    className={cn(
      'relative flex min-w-0 flex-col gap-2',
      use(AreRows) && rowClass,
      className,
    )}
  >
    <Label htmlFor={id}>{label}</Label>
    {children}
    {action}
  </div>
);
