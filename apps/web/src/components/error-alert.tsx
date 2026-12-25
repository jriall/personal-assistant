import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export function ErrorAlert({
  title,
  error,
}: {
  title: string;
  error: Error | null;
}) {
  if (!error) return null;
  return (
    <Alert variant="destructive">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{error.message}</AlertDescription>
    </Alert>
  );
}
