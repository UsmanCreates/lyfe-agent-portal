"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatGmd } from "@/lib/currency/format";

// Generic stats tile shared by the "Today" and "This Week" cards. Both show
// a count and the GMD sum underneath; the parent computes whichever window
// it cares about and passes the numbers in.
interface Props {
  title: string;
  count: number | undefined;
  sumMinor: number | undefined;
  isPending: boolean;
}

export function PeriodStatsCard({ title, count, sumMinor, isPending }: Props) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <>
            <Skeleton className="mb-2 h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </>
        ) : (
          <>
            <p className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {count ?? 0}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatGmd(sumMinor ?? 0)} total
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
