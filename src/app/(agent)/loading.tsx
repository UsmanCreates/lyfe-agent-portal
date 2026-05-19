import { Skeleton } from "@/components/ui/skeleton";

// Suspense fallback rendered while an agent route's data is loading. We
// keep the AgentShell visible (top bar + sidebar) and only swap out the
// inner main column with skeletons that loosely match the dashboard
// rhythm — three stat tiles + a content block + a side panel — so the
// user sees roughly where content will land.
export default function AgentLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <Skeleton className="h-8 w-40" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
      <Skeleton className="h-24 w-full rounded-lg" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 w-full rounded-lg lg:col-span-2" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    </div>
  );
}
