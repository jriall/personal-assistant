'use client';

import { PlusIcon } from 'lucide-react';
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
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

/** Makes a + button quieter, on a page that can have several. */
export const InSection = createContext(false);

/** A + button that opens a form. The form starts afresh each time. */
export function CreateDialog({
  title,
  startsOpen = false,
  children,
}: {
  title: string;
  startsOpen?: boolean;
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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children(() => setOpen(false))}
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
  function submit(event: FormEvent) {
    event.preventDefault();
    if (canSubmit) onSubmit();
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {children}
      <DialogFooter>
        <Button type="submit" disabled={!canSubmit}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

export const FormField = ({
  id,
  label,
  action,
  children,
}: {
  id: string;
  label: string;
  /** A button beside the label, which comes after the field for the keyboard. */
  action?: ReactNode;
  children: ReactNode;
}) => (
  <div className="relative flex min-w-0 flex-col gap-2">
    <Label htmlFor={id}>{label}</Label>
    {children}
    {action}
  </div>
);
