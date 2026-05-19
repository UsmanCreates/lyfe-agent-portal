"use client";

import { useQuery } from "@tanstack/react-query";
import { Clock, RefreshCw, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "@/lib/toast";

import { LogoutButton } from "@/components/shared/logout-button";
import { LoadingScreen } from "@/components/shared/loading-screen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getMyKycStatus } from "@/lib/api/kyc";
import { useAuthStore } from "@/stores/auth.store";
import type { KycStatus, KycSubmission } from "@/types";

const POLL_INTERVAL_MS = 30_000;

export default function KycPendingPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const user = useAuthStore((s) => s.user);

  // Pull the submission and keep it fresh so we notice approve/reject the
  // next time the reviewer acts.
  const query = useQuery({
    queryKey: ["kyc", "me"],
    queryFn: getMyKycStatus,
    refetchInterval: (q) => {
      // Stop polling once we've reached a terminal status — keeps the network
      // panel quiet and avoids burning chaos rolls on something we're done
      // watching.
      const data = q.state.data;
      if (data?.status === "approved" || data?.status === "rejected") {
        return false;
      }
      return POLL_INTERVAL_MS;
    },
    refetchIntervalInBackground: true,
  });

  // Mirror status changes back into the auth store so the role-hint cookie
  // flips at the same moment the UI changes. We track the last status we
  // synced so we don't keep re-writing the cookie on every poll.
  const lastSyncedStatus = useRef<KycStatus | null>(null);
  useEffect(() => {
    const status = query.data?.status;
    if (!status || !user || user.role !== "agent") return;
    if (lastSyncedStatus.current === status) return;
    lastSyncedStatus.current = status;
    if (status === user.kycStatus) return;
    const current = useAuthStore.getState();
    setSession({
      user: { ...user, kycStatus: status },
      accessToken: current.accessToken ?? "",
      refreshToken: current.refreshToken ?? "",
    });
  }, [query.data?.status, user, setSession]);

  // On approval, toast + bounce. Middleware will allow /dashboard once the
  // store-driven cookie update lands.
  useEffect(() => {
    if (query.data?.status === "approved") {
      toast.success("KYC approved. Welcome aboard!");
      router.push("/dashboard");
    }
  }, [query.data?.status, router]);

  // No submission yet (typical for an agent who accepted an invite and hasn't
  // run the wizard). Redirect to /kyc. Running this in an effect (rather than
  // during render) keeps it out of the render path and matches React's rules
  // — `router.replace` during render was racy and could fire repeatedly.
  const noSubmission =
    query.isSuccess && query.data === null;
  useEffect(() => {
    if (noSubmission) {
      router.replace("/kyc");
    }
  }, [noSubmission, router]);

  if (query.isPending || noSubmission) {
    return <LoadingScreen message="Loading your status…" />;
  }

  if (!query.data) {
    // Error case (query failed). Bounce to /kyc as the safest fallback.
    if (typeof window !== "undefined") router.replace("/kyc");
    return <LoadingScreen message="Loading your status…" />;
  }

  return (
    <div className="mx-auto max-w-xl p-6 sm:p-8">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">KYC status</h1>
        <LogoutButton />
      </header>

      {query.data.status === "rejected" ? (
        <RejectedCard submission={query.data} onResubmit={() => router.push("/kyc")} />
      ) : (
        <PendingCard submission={query.data} onRefresh={() => query.refetch()} />
      )}
    </div>
  );
}

function PendingCard({
  submission,
  onRefresh,
}: {
  submission: KycSubmission;
  onRefresh: () => void;
}) {
  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Your KYC is under review</CardTitle>
          <Badge variant="secondary" className="gap-1">
            <Clock className="h-3 w-3" />
            Pending
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-muted-foreground">
          A super admin will review your documents shortly. Typical turnaround
          is <strong>24–48 hours</strong>. We check for status updates every 30
          seconds while you&apos;re on this page.
        </p>
        <dl className="grid grid-cols-3 gap-2 rounded-md bg-muted/50 p-3 text-xs">
          <dt className="text-muted-foreground">Submission ID</dt>
          <dd className="col-span-2 font-mono">{submission.id}</dd>
          <dt className="text-muted-foreground">Submitted</dt>
          <dd className="col-span-2">
            {new Date(submission.submittedAt).toLocaleString()}
          </dd>
          <dt className="text-muted-foreground">Status</dt>
          <dd className="col-span-2 capitalize">{submission.status}</dd>
        </dl>
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={onRefresh}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Check now
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function RejectedCard({
  submission,
  onResubmit,
}: {
  submission: KycSubmission;
  onResubmit: () => void;
}) {
  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Your KYC was rejected</CardTitle>
          <Badge variant="destructive" className="gap-1">
            <XCircle className="h-3 w-3" />
            Rejected
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {submission.rejectionReason && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3">
            <p className="font-medium">Reason</p>
            <p className="mt-1 text-muted-foreground">
              {submission.rejectionReason}
            </p>
          </div>
        )}
        <p className="text-muted-foreground">
          Fix the issues above and resubmit. Your previous answers are
          pre-filled so you only need to update what changed.
        </p>
        <dl className="grid grid-cols-3 gap-2 rounded-md bg-muted/50 p-3 text-xs">
          <dt className="text-muted-foreground">Submission ID</dt>
          <dd className="col-span-2 font-mono">{submission.id}</dd>
        </dl>
        <div className="flex justify-end">
          <Button onClick={onResubmit}>Resubmit</Button>
        </div>
      </CardContent>
    </Card>
  );
}
