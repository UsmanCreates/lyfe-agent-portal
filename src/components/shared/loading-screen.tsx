import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

// Full-viewport spinner. Used by MswProvider (which gates the whole app
// behind MSW boot when mocks are on) and any Suspense fallback that needs
// to fill the page. Respects the theme via bg-background.
export function LoadingScreen({
  message,
  className,
}: {
  message?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-screen items-center justify-center bg-background",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3">
        <Loader2
          className="h-8 w-8 animate-spin text-muted-foreground"
          aria-hidden
        />
        {message ? (
          <p className="text-sm text-muted-foreground">{message}</p>
        ) : (
          <span className="sr-only">Loading</span>
        )}
      </div>
    </div>
  );
}

// Smaller inline variant for waiting states inside a page (not full-viewport).
export function InlineLoader({
  message,
  className,
}: {
  message?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 text-sm text-muted-foreground",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      <span>{message ?? "Loading…"}</span>
    </div>
  );
}
