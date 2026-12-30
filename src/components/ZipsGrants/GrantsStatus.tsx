import { Loader2 } from "lucide-react";

interface Props {
  isLoading: boolean;
  error: string | any;
  onRetry?: () => void;
}

/** Shared by the Grants and Charts tabs, which show the same grants data. */
export function GrantsStatus({ isLoading, error, onRetry }: Props) {
  return (
    <>
      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span className="ml-2 text-muted-foreground text-sm">
            Loading Grants...
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 mt-4"
        >
          <p className="text-sm text-destructive">Failed to load Grants!</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 cursor-pointer text-sm text-foreground underline"
            >
              Try again
            </button>
          )}
        </div>
      )}
    </>
  );
}
