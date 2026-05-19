import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

// Standardised empty-state visual. Use whenever a list / table / panel can
// have no content. Keeps spacing and typography consistent across the app
// so empty states don't each end up bespoke.
//
//   <EmptyState
//     icon={Inbox}
//     title="No transactions yet"
//     description="Your first deposit will show up here."
//     action={<Button asChild><Link href="/deposit">New deposit</Link></Button>}
//   />
interface Props {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: Props) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-12 text-center",
        className,
      )}
      role="status"
    >
      <div className="rounded-full bg-muted p-3 text-muted-foreground">
        <Icon className="h-6 w-6" aria-hidden />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium">{title}</p>
        {description ? (
          <p className="max-w-sm text-xs text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
