import { errorMessage, isBadFile } from '@personal-assistant/shared';
import { Button } from '@/components/ui/button';
import type { useUploads } from '@/hooks/use-uploads';

/** Says why each file could not be added, and offers to try again. */
export const FailedUploads = ({
  uploads: { failed, retry, remove },
}: {
  uploads: ReturnType<typeof useUploads>;
}) =>
  failed.map((upload) => {
    const { id, file, error } = upload;
    return (
      <div key={id} className="flex flex-wrap items-center gap-2 text-sm">
        <p className="wrap-anywhere text-destructive">
          {`${file.name}: ${errorMessage(error)}`}
        </p>
        {!isBadFile(error) && (
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Retry ${file.name}`}
            onClick={() => retry(upload)}
          >
            Retry
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Dismiss ${file.name}`}
          onClick={() => remove(id)}
        >
          Dismiss
        </Button>
      </div>
    );
  });
