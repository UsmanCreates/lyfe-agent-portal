"use client";

import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/toast";

import { KycRejectDialog } from "@/components/admin/kyc-queue/kyc-reject-dialog";
import { InlineLoader } from "@/components/shared/loading-screen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { getAgentById } from "@/lib/api/agents";
import { approveKyc } from "@/lib/api/kyc";
import { cn } from "@/lib/utils";
import {
  ApiError,
  type KycStatus,
  type KycSubmission,
  type PrimaryDocType,
  type SupportingDocType,
} from "@/types";

const PRIMARY_LABEL: Record<PrimaryDocType, string> = {
  national_id: "National ID",
  drivers_license: "Driver's License",
  passport: "Passport",
};

const SUPPORTING_LABEL: Record<SupportingDocType, string> = {
  utility_bill: "Utility Bill",
  tin_certificate: "TIN Certificate",
  business_license: "Business License",
  other: "Other supporting document",
};

interface Props {
  submission: KycSubmission | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecision: () => void;
}

export function KycReviewModal({
  submission,
  open,
  onOpenChange,
  onDecision,
}: Props) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [approving, setApproving] = useState(false);

  // Fetch the agent record so we can show the canonical "current" info
  // (status, float, etc.) next to the submitted KYC snapshot.
  const agentQuery = useQuery({
    queryKey: ["admin", "agent", submission?.agentId],
    queryFn: () =>
      submission ? getAgentById(submission.agentId) : Promise.resolve(null),
    enabled: open && submission !== null,
    staleTime: 30_000,
  });

  async function handleApprove() {
    if (!submission) return;
    setApproving(true);
    try {
      await approveKyc(submission.id);
      toast.success("KYC approved. Notification sent to the agent.");
      onDecision();
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn't approve the submission.",
      );
    } finally {
      setApproving(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        {/* Wider than the default — KYC reviews surface a lot of fields. */}
        <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>KYC review</DialogTitle>
          </DialogHeader>

          {!submission ? null : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-muted-foreground">
                  {submission.id}
                </span>
                <KycBadge status={submission.status} />
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {/* Left — applicant + form data */}
                <div className="space-y-4">
                  <Section title="Agent">
                    {agentQuery.isPending ? (
                      <InlineLoader message="Loading agent…" />
                    ) : agentQuery.data ? (
                      <>
                        <Row label="Full name" value={agentQuery.data.fullName} />
                        <Row label="Agent ID" value={agentQuery.data.id} />
                        <Row label="Email" value={agentQuery.data.email} />
                        <Row
                          label="Phone"
                          value={`${agentQuery.data.countryCode}${agentQuery.data.phone}`}
                        />
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Agent record not found.
                      </p>
                    )}
                  </Section>

                  <Section title="Personal details">
                    <Row label="Full name" value={submission.personal.fullName} />
                    <Row
                      label="Date of birth"
                      value={submission.personal.dateOfBirth}
                    />
                    <Row
                      label="Gender"
                      value={submission.personal.gender.replace(/_/g, " ")}
                    />
                    <Row
                      label="Nationality"
                      value={submission.personal.nationality}
                    />
                    <Row
                      label="Address"
                      value={submission.personal.residentialAddress}
                    />
                  </Section>

                  <Section title="Agency">
                    <Row label="Name" value={submission.agency.agencyName} />
                    <Row label="Address" value={submission.agency.agencyAddress} />
                    <Row
                      label="Business type"
                      value={submission.agency.businessType.replace(/_/g, " ")}
                    />
                    {submission.agency.tin ? (
                      <Row label="TIN" value={submission.agency.tin} />
                    ) : null}
                  </Section>

                  <Section title="Timeline">
                    <Row
                      label="Submitted"
                      value={format(new Date(submission.submittedAt), "PPp")}
                    />
                    {submission.reviewedAt ? (
                      <Row
                        label={
                          submission.status === "approved"
                            ? "Approved"
                            : "Reviewed"
                        }
                        value={format(new Date(submission.reviewedAt), "PPp")}
                      />
                    ) : null}
                    {submission.rejectionReason ? (
                      <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs">
                        <strong>Previous reject reason:</strong>{" "}
                        {submission.rejectionReason}
                      </div>
                    ) : null}
                  </Section>
                </div>

                {/* Right — document previews */}
                <div className="space-y-3">
                  <Section title="Documents">
                    <DocCard
                      label={`${PRIMARY_LABEL[submission.documents.primary.type]} — front`}
                      url={submission.documents.primary.frontUrl}
                    />
                    {submission.documents.primary.backUrl ? (
                      <DocCard
                        label={`${PRIMARY_LABEL[submission.documents.primary.type]} — back`}
                        url={submission.documents.primary.backUrl}
                      />
                    ) : null}
                    <DocCard
                      label="Selfie"
                      url={submission.documents.selfieUrl}
                    />
                    {submission.documents.supporting ? (
                      <DocCard
                        label={
                          SUPPORTING_LABEL[
                            submission.documents.supporting.type
                          ]
                        }
                        url={submission.documents.supporting.url}
                      />
                    ) : null}
                  </Section>
                </div>
              </div>

              <Separator />

              {/* Decision buttons — only enabled while the submission is
                   still pending; once approved/rejected we render the
                   already-decided state instead. */}
              {submission.status === "pending" ? (
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setRejectOpen(true)}
                    disabled={approving}
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Reject
                  </Button>
                  <Button
                    type="button"
                    onClick={handleApprove}
                    disabled={approving}
                  >
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    {approving ? "Approving…" : "Approve"}
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  This submission has already been{" "}
                  <strong className="capitalize">{submission.status}</strong>.
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <KycRejectDialog
        submissionId={submission?.id ?? null}
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        onRejected={() => {
          onDecision();
          onOpenChange(false);
        }}
      />
    </>
  );
}

// ---------- Pieces ----------

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

function lastSegment(url: string): string {
  const idx = url.lastIndexOf("/");
  return idx === -1 ? url : url.slice(idx + 1);
}

// Document "preview" placeholder. Real previews would render the image or
// embed the PDF; for v1 mocks we just show the filename + an icon hinting
// at the type, since URLs are `mock://uploads/<uuid>` strings.
function DocCard({ label, url }: { label: string; url: string }) {
  const ext = url.split(".").pop()?.toLowerCase();
  const isImage = ext === "jpg" || ext === "jpeg" || ext === "png";
  const Icon = isImage ? ImageIcon : FileText;
  return (
    <div className="rounded-md border bg-muted/30 p-3">
      <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        <span>{label}</span>
      </div>
      <p
        className="truncate font-mono text-xs"
        title={lastSegment(url)}
      >
        {lastSegment(url)}
      </p>
    </div>
  );
}

function KycBadge({ status }: { status: KycStatus }) {
  const styles: Record<KycStatus, string> = {
    approved:
      "bg-green-600/15 text-green-700 dark:bg-green-500/20 dark:text-green-400",
    pending: "bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400",
    rejected: "bg-destructive/15 text-destructive",
  };
  return (
    <Badge
      variant="outline"
      className={cn("border-transparent text-xs capitalize", styles[status])}
    >
      {status}
    </Badge>
  );
}
