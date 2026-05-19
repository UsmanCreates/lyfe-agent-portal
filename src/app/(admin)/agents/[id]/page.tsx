"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowLeft,
  CheckCircle2,
  CircleSlash,
  FileText,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "@/lib/toast";

import { AdjustFloatDialog } from "@/components/admin/adjust-float-dialog";
import { AgentKycSheet } from "@/components/admin/agent-kyc-sheet";
import { BlockAgentDialog } from "@/components/admin/block-agent-dialog";
import { TransactionDetailSheet } from "@/components/agent/transactions/transaction-detail-sheet";
import {
  TransactionTable,
  type TableTransaction,
  type TransactionTableSort,
} from "@/components/shared/TransactionTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getAgentById, unblockAgent } from "@/lib/api/agents";
import { listAuditLog } from "@/lib/api/admin";
import { listAllTransactions } from "@/lib/api/transactions";
import { formatGmd } from "@/lib/currency/format";
import { cn } from "@/lib/utils";
import {
  ApiError,
  type AgentStatus,
  type AuditLogEntry,
  type KycStatus,
} from "@/types";

interface Props {
  params: { id: string };
}

const TX_PAGE_SIZE = 10;
const DEFAULT_SORT: TransactionTableSort = { by: "createdAt", dir: "desc" };

export default function AdminAgentDetailPage({ params }: Props) {
  const queryClient = useQueryClient();
  const { id } = params;

  const agentQuery = useQuery({
    queryKey: ["admin", "agent", id],
    queryFn: () => getAgentById(id),
    staleTime: 30_000,
  });

  // Block-dialog / unblock-confirm state. Sheets for KYC + tx detail.
  const [blockOpen, setBlockOpen] = useState(false);
  const [floatOpen, setFloatOpen] = useState(false);
  const [kycOpen, setKycOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<TableTransaction | null>(null);
  const [unblocking, setUnblocking] = useState(false);

  // --- Transactions panel state ---
  const [txPage, setTxPage] = useState(1);
  const [txSort, setTxSort] = useState<TransactionTableSort>(DEFAULT_SORT);
  const txParams = useMemo(
    () => ({
      agentId: id,
      page: txPage,
      pageSize: TX_PAGE_SIZE,
      sortBy: txSort.by,
      sortDir: txSort.dir,
    }),
    [id, txPage, txSort],
  );
  const txQuery = useQuery({
    queryKey: ["admin", "transactions", txParams],
    queryFn: () => listAllTransactions(txParams),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  // --- Audit log panel ---
  const auditQuery = useQuery({
    queryKey: ["admin", "audit", { targetId: id }],
    queryFn: () => listAuditLog({ targetId: id, limit: 50 }),
    staleTime: 30_000,
  });

  function invalidateAfterMutation() {
    queryClient.invalidateQueries({ queryKey: ["admin", "agent", id] });
    queryClient.invalidateQueries({ queryKey: ["admin", "agents"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "audit"] });
  }

  async function handleUnblock() {
    if (!agentQuery.data) return;
    setUnblocking(true);
    try {
      await unblockAgent(id);
      toast.success(`${agentQuery.data.fullName} unblocked.`);
      invalidateAfterMutation();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Couldn't unblock the agent.",
      );
    } finally {
      setUnblocking(false);
    }
  }

  if (agentQuery.isPending) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!agentQuery.data) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
        <BackLink />
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">
              Agent not found.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const agent = agentQuery.data;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <BackLink />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Profile card spans 2 cols on desktop */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle className="text-lg">{agent.fullName}</CardTitle>
              <p className="font-mono text-xs text-muted-foreground">
                {agent.id}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={agent.status} />
              <KycBadge status={agent.kycStatus} />
            </div>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Row label="Agency" value={agent.agencyName} />
              <Row label="Agency address" value={agent.agencyAddress || "—"} />
              <Row label="Email" value={agent.email} />
              <Row
                label="Phone"
                value={`${agent.countryCode}${agent.phone}`}
              />
              <Row
                label="Float"
                value={formatGmd(agent.floatBalance)}
                valueClassName="font-mono"
              />
              <Row
                label="Joined"
                value={new Date(agent.createdAt).toLocaleDateString()}
              />
            </dl>
          </CardContent>
        </Card>

        {/* Quick actions panel */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {agent.status === "active" ? (
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setBlockOpen(true)}
              >
                <CircleSlash className="mr-2 h-4 w-4" />
                Block agent
              </Button>
            ) : (
              <Button
                variant="default"
                className="w-full"
                onClick={handleUnblock}
                disabled={unblocking}
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                {unblocking ? "Unblocking…" : "Unblock agent"}
              </Button>
            )}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setFloatOpen(true)}
            >
              <Wallet className="mr-2 h-4 w-4" />
              Adjust float
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setKycOpen(true)}
            >
              <FileText className="mr-2 h-4 w-4" />
              View KYC documents
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Transaction history scoped to this agent */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Transaction history</CardTitle>
        </CardHeader>
        <CardContent>
          <TransactionTable
            scope="admin"
            data={txQuery.data?.items}
            total={txQuery.data?.total ?? 0}
            isPending={txQuery.isPending}
            page={txPage}
            pageSize={TX_PAGE_SIZE}
            sort={txSort}
            onPageChange={setTxPage}
            onSortChange={(next) => {
              setTxSort(next ?? DEFAULT_SORT);
              setTxPage(1);
            }}
            onRowClick={setSelectedTx}
          />
        </CardContent>
      </Card>

      {/* Audit log scoped to this agent */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Audit log</CardTitle>
        </CardHeader>
        <CardContent>
          <AuditList
            entries={auditQuery.data?.items}
            isPending={auditQuery.isPending}
          />
        </CardContent>
      </Card>

      {/* Dialogs + sheets */}
      <BlockAgentDialog
        agent={agent}
        open={blockOpen}
        onOpenChange={setBlockOpen}
        onBlocked={invalidateAfterMutation}
      />
      <AdjustFloatDialog
        agent={agent}
        open={floatOpen}
        onOpenChange={setFloatOpen}
        onAdjusted={invalidateAfterMutation}
      />
      <AgentKycSheet
        agentId={kycOpen ? id : null}
        open={kycOpen}
        onOpenChange={setKycOpen}
      />
      <TransactionDetailSheet
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </div>
  );
}

// ---------- Pieces ----------

function BackLink() {
  return (
    <Link
      href="/agents"
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      All agents
    </Link>
  );
}

function Row({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("text-sm", valueClassName)}>{value}</dd>
    </div>
  );
}

function StatusBadge({ status }: { status: AgentStatus }) {
  if (status === "blocked") {
    return (
      <Badge
        variant="outline"
        className="border-transparent bg-destructive/15 text-destructive"
      >
        Blocked
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-transparent bg-green-600/15 text-green-700 dark:bg-green-500/20 dark:text-green-400"
    >
      Active
    </Badge>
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

function AuditList({
  entries,
  isPending,
}: {
  entries: ReadonlyArray<AuditLogEntry> | undefined;
  isPending: boolean;
}) {
  if (isPending) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    );
  }
  if (!entries || entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No audit-log entries for this agent yet.
      </p>
    );
  }
  return (
    <ul className="divide-y">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex items-start gap-3 py-2 text-sm"
        >
          <span className="font-mono text-xs text-muted-foreground">
            {entry.action}
          </span>
          <span className="flex-1 truncate text-xs text-muted-foreground">
            by {entry.actorRole} {entry.actorId}
            {entry.metadata
              ? ` · ${formatMetadata(entry.metadata)}`
              : null}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(entry.timestamp), {
              addSuffix: true,
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}

function formatMetadata(metadata: Record<string, unknown>): string {
  // Compact human-readable summary. Numbers get a hint of structure
  // (positive/negative); strings are left as-is.
  return Object.entries(metadata)
    .slice(0, 3)
    .map(([k, v]) => {
      if (typeof v === "number") {
        const sign = v > 0 ? "+" : "";
        return `${k}: ${sign}${v}`;
      }
      return `${k}: ${String(v)}`;
    })
    .join(", ");
}
