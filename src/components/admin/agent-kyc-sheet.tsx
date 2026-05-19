"use client";

import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

import { InlineLoader } from "@/components/shared/loading-screen";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getAgentKyc } from "@/lib/api/admin";
import { cn } from "@/lib/utils";
import type {
  KycStatus,
  PrimaryDocType,
  SupportingDocType,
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
  other: "Other",
};

function lastSegment(url: string): string {
  const idx = url.lastIndexOf("/");
  return idx === -1 ? url : url.slice(idx + 1);
}

interface Props {
  agentId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AgentKycSheet({ agentId, open, onOpenChange }: Props) {
  const query = useQuery({
    queryKey: ["admin", "agent", agentId, "kyc"],
    queryFn: () => (agentId ? getAgentKyc(agentId) : Promise.resolve(null)),
    enabled: open && agentId !== null,
    staleTime: 30_000,
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>KYC documents</SheetTitle>
          <SheetDescription>
            Submission metadata for this agent.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 px-4 sm:px-6">
          {query.isPending && open ? (
            <InlineLoader message="Loading KYC…" />
          ) : !query.data ? (
            <p className="text-sm text-muted-foreground">
              No KYC submission on file.
            </p>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-muted-foreground">
                  {query.data.id}
                </span>
                <KycBadge status={query.data.status} />
              </div>

              <Separator />

              <Section title="Personal">
                <Row label="Full name" value={query.data.personal.fullName} />
                <Row label="DOB" value={query.data.personal.dateOfBirth} />
                <Row
                  label="Gender"
                  value={query.data.personal.gender.replace(/_/g, " ")}
                />
                <Row
                  label="Nationality"
                  value={query.data.personal.nationality}
                />
                <Row
                  label="Address"
                  value={query.data.personal.residentialAddress}
                />
              </Section>

              <Section title="Agency">
                <Row label="Name" value={query.data.agency.agencyName} />
                <Row label="Address" value={query.data.agency.agencyAddress} />
                <Row
                  label="Business type"
                  value={query.data.agency.businessType.replace(/_/g, " ")}
                />
                {query.data.agency.tin ? (
                  <Row label="TIN" value={query.data.agency.tin} />
                ) : null}
              </Section>

              <Section title="Documents">
                <DocRow
                  label={`${PRIMARY_LABEL[query.data.documents.primary.type]} — front`}
                  value={lastSegment(query.data.documents.primary.frontUrl)}
                />
                {query.data.documents.primary.backUrl ? (
                  <DocRow
                    label={`${PRIMARY_LABEL[query.data.documents.primary.type]} — back`}
                    value={lastSegment(query.data.documents.primary.backUrl)}
                  />
                ) : null}
                <DocRow
                  label="Selfie"
                  value={lastSegment(query.data.documents.selfieUrl)}
                />
                {query.data.documents.supporting ? (
                  <DocRow
                    label={
                      SUPPORTING_LABEL[query.data.documents.supporting.type]
                    }
                    value={lastSegment(query.data.documents.supporting.url)}
                  />
                ) : null}
              </Section>

              <Separator />

              <Section title="Timeline">
                <Row
                  label="Submitted"
                  value={format(new Date(query.data.submittedAt), "PPp")}
                />
                {query.data.reviewedAt ? (
                  <Row
                    label={
                      query.data.status === "approved"
                        ? "Approved"
                        : "Reviewed"
                    }
                    value={format(new Date(query.data.reviewedAt), "PPp")}
                  />
                ) : null}
                {query.data.rejectionReason ? (
                  <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs">
                    <strong>Reason:</strong> {query.data.rejectionReason}
                  </div>
                ) : null}
              </Section>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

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

function DocRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span
        className="truncate font-mono text-xs"
        title={value}
      >
        {value}
      </span>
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
