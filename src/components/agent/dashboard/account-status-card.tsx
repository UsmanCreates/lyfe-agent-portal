"use client";

import { CheckCircle2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyAgent } from "@/hooks/useMyAgent";
import { cn } from "@/lib/utils";
import type { KycStatus } from "@/types";

// Side-panel summary of who the agent is and what their account state is.
// Middleware only lets approved agents reach this page, but we render the
// other KYC states defensively in case middleware ever lags behind the
// store (e.g. after a status change that hasn't refreshed the cookie yet).
function KycBadge({ status }: { status: KycStatus }) {
  if (status === "approved") {
    return (
      <Badge
        variant="outline"
        className="border-transparent bg-green-600/15 text-green-700 dark:bg-green-500/20 dark:text-green-400"
      >
        <CheckCircle2 className="mr-1 h-3 w-3" />
        Approved
      </Badge>
    );
  }
  if (status === "rejected") return <Badge variant="destructive">Rejected</Badge>;
  return <Badge variant="secondary">Pending</Badge>;
}

export function AccountStatusCard() {
  const query = useMyAgent();

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Account</CardTitle>
      </CardHeader>
      <CardContent>
        {query.isPending ? (
          <div className="space-y-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-48" />
          </div>
        ) : query.isError || !query.data ? (
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load account info.
          </p>
        ) : (
          <dl className="space-y-3 text-sm">
            <Row label="Full name" value={query.data.fullName} />
            <Row label="Agency" value={query.data.agencyName} />
            <Row
              label="Address"
              value={query.data.agencyAddress || "—"}
              valueClassName="text-xs leading-snug"
            />
            <Separator />
            <Row label="KYC" value={<KycBadge status={query.data.kycStatus} />} />
            <Row
              label="Status"
              value={
                <Badge
                  variant="outline"
                  className={cn(
                    "capitalize",
                    query.data.status === "blocked" &&
                      "border-transparent bg-destructive/15 text-destructive",
                  )}
                >
                  {query.data.status}
                </Badge>
              }
            />
          </dl>
        )}
      </CardContent>
    </Card>
  );
}

function Row({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: React.ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("text-right text-sm font-medium", valueClassName)}>
        {value}
      </dd>
    </div>
  );
}
