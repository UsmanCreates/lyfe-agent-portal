"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { differenceInCalendarDays, format } from "date-fns";
import { useState } from "react";

import { KycReviewModal } from "@/components/admin/kyc-queue/kyc-review-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { listKycQueue } from "@/lib/api/kyc";
import { cn } from "@/lib/utils";
import type { KycStatus, KycSubmission } from "@/types";

const TABS: ReadonlyArray<{ value: KycStatus; label: string }> = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export default function AdminKycQueuePage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<KycStatus>("pending");
  const [reviewing, setReviewing] = useState<KycSubmission | null>(null);

  const query = useQuery({
    queryKey: ["admin", "kyc", { status: tab }],
    queryFn: () => listKycQueue({ status: tab }),
    staleTime: 30_000,
  });

  function handleDecision() {
    // Approve / reject lands here — refresh every kyc-queue tab so the
    // counts and items match the new state.
    queryClient.invalidateQueries({ queryKey: ["admin", "kyc"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "agent"] });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">KYC queue</h1>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as KycStatus)}>
        <TabsList className="grid w-full max-w-md grid-cols-3">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map((t) => (
          <TabsContent key={t.value} value={t.value} className="pt-4">
            <KycList
              data={query.data?.items}
              isPending={query.isPending}
              status={t.value}
              onReview={setReviewing}
            />
          </TabsContent>
        ))}
      </Tabs>

      <KycReviewModal
        submission={reviewing}
        open={reviewing !== null}
        onOpenChange={(open) => {
          if (!open) setReviewing(null);
        }}
        onDecision={handleDecision}
      />
    </div>
  );
}

function KycList({
  data,
  isPending,
  status,
  onReview,
}: {
  data: ReadonlyArray<KycSubmission> | undefined;
  isPending: boolean;
  status: KycStatus;
  onReview: (submission: KycSubmission) => void;
}) {
  if (isPending) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full rounded-lg" />
        ))}
      </div>
    );
  }
  if (!data || data.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        No {status} submissions.
      </p>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((submission) => (
        <KycCard
          key={submission.id}
          submission={submission}
          onReview={onReview}
        />
      ))}
    </div>
  );
}

function KycCard({
  submission,
  onReview,
}: {
  submission: KycSubmission;
  onReview: (submission: KycSubmission) => void;
}) {
  const submittedAt = new Date(submission.submittedAt);
  const daysPending =
    submission.status === "pending"
      ? differenceInCalendarDays(new Date(), submittedAt)
      : null;

  return (
    <Card>
      <CardContent className="space-y-3 pt-6">
        <div className="space-y-0.5">
          <p className="text-base font-medium leading-tight">
            {submission.personal.fullName}
          </p>
          <p className="text-xs text-muted-foreground">
            {submission.agency.agencyName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Submitted {format(submittedAt, "MMM d")}</span>
          {daysPending != null ? (
            <>
              <span>·</span>
              <span
                className={cn(
                  daysPending >= 2
                    ? "font-medium text-amber-600 dark:text-amber-400"
                    : undefined,
                )}
              >
                {daysPending === 0
                  ? "today"
                  : `${daysPending} day${daysPending === 1 ? "" : "s"} pending`}
              </span>
            </>
          ) : null}
        </div>

        {submission.status !== "pending" ? (
          <DecisionMeta submission={submission} />
        ) : null}

        <div className="flex justify-end">
          <Button size="sm" onClick={() => onReview(submission)}>
            Review
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function DecisionMeta({ submission }: { submission: KycSubmission }) {
  if (submission.status === "approved" && submission.reviewedAt) {
    return (
      <Badge
        variant="outline"
        className="border-transparent bg-green-600/15 text-green-700 dark:bg-green-500/20 dark:text-green-400"
      >
        Approved {format(new Date(submission.reviewedAt), "MMM d")}
      </Badge>
    );
  }
  if (submission.status === "rejected") {
    return (
      <div className="space-y-1">
        <Badge variant="destructive">
          Rejected
          {submission.reviewedAt
            ? ` ${format(new Date(submission.reviewedAt), "MMM d")}`
            : ""}
        </Badge>
        {submission.rejectionReason ? (
          <p className="text-xs text-muted-foreground">
            {submission.rejectionReason}
          </p>
        ) : null}
      </div>
    );
  }
  return null;
}
