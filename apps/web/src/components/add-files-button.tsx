import { useRef, type ReactNode, type Ref } from 'react';
import { Button } from '@/components/ui/button';

/** Opens the browser's own way of choosing files. */
export function AddFilesButton({
  ref,
  accept,
  disabled,
  onChoose,
  children,
}: {
  ref: Ref<HTMLButtonElement>;
  /** Types and endings, with commas between them. */
  accept: string;
  disabled: boolean;
  onChoose: (files: File[]) => void;
  children: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        ref={ref}
        variant="ghost"
        // Quiet, because it is on every page and seldom used. Its icon is level
        // with the text around it.
        className="-ml-2.5 self-start text-muted-foreground"
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        {children}
      </Button>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple
        hidden
        onChange={({ target }) => {
          onChoose([...(target.files ?? [])]);
          // Otherwise choosing the same file again would do nothing.
          target.value = '';
        }}
      />
    </>
  );
}
