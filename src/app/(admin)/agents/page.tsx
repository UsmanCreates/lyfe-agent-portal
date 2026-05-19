"use client";

import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  CheckCircle2,
  ListFilter,
  Search,
  ShieldQuestion,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { InviteAgentDialog } from "@/components/admin/invite-agent-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listAgents } from "@/lib/api/agents";
import { formatGmd } from "@/lib/currency/format";
import { cn } from "@/lib/utils";
import type { Agent, AgentStatus, KycStatus } from "@/types";

export default function AdminAgentsPage() {
  const [search, setSearch] = useState("");
  const [statuses, setStatuses] = useState<ReadonlyArray<AgentStatus>>([]);
  const [kycStatuses, setKycStatuses] = useState<ReadonlyArray<KycStatus>>([]);

  // The list endpoint takes single-valued status / kyc params, so for the
  // multi-select UI we fan out to one query per selected status. For the
  // mock dataset (3 agents) this is fine; the real backend will accept
  // arrays directly.
  const query = useQuery({
    queryKey: ["admin", "agents", { search, statuses, kycStatuses }],
    queryFn: async () => {
      // One request per status × kyc combo, then dedupe. Empty arrays mean
      // "no filter" → a single un-filtered request.
      const statusList: Array<AgentStatus | undefined> =
        statuses.length === 0 ? [undefined] : [...statuses];
      const kycList: Array<KycStatus | undefined> =
        kycStatuses.length === 0 ? [undefined] : [...kycStatuses];
      const results = await Promise.all(
        statusList.flatMap((s) =>
          kycList.map((k) =>
            listAgents({
              q: search.trim() || undefined,
              status: s,
              kyc: k,
            }),
          ),
        ),
      );
      const seen = new Set<string>();
      const items: Agent[] = [];
      for (const r of results) {
        for (const a of r.items) {
          if (!seen.has(a.id)) {
            seen.add(a.id);
            items.push(a);
          }
        }
      }
      return items;
    },
    staleTime: 30_000,
  });

  function clearFilters() {
    setSearch("");
    setStatuses([]);
    setKycStatuses([]);
  }
  const filtered =
    search.trim().length > 0 || statuses.length > 0 || kycStatuses.length > 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Agents</h1>
        <InviteAgentDialog />
      </header>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        statuses={statuses}
        onStatusesChange={setStatuses}
        kycStatuses={kycStatuses}
        onKycStatusesChange={setKycStatuses}
        onClear={clearFilters}
        showClear={filtered}
      />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Agency</TableHead>
              <TableHead className="hidden md:table-cell">Phone</TableHead>
              <TableHead className="hidden md:table-cell">Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>KYC</TableHead>
              <TableHead className="text-right">Float</TableHead>
              <TableHead className="hidden lg:table-cell">Joined</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isPending ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 9 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-20" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : !query.data || query.data.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="h-32 text-center text-sm text-muted-foreground"
                >
                  No agents match your filters.
                </TableCell>
              </TableRow>
            ) : (
              query.data.map((agent) => (
                <TableRow key={agent.id}>
                  <TableCell className="font-medium">
                    {agent.fullName}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {agent.agencyName}
                  </TableCell>
                  <TableCell className="hidden text-sm md:table-cell">
                    {agent.countryCode}
                    {agent.phone}
                  </TableCell>
                  <TableCell className="hidden text-sm md:table-cell">
                    {agent.email}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={agent.status} />
                  </TableCell>
                  <TableCell>
                    <KycBadge status={agent.kycStatus} />
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatGmd(agent.floatBalance)}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                    {format(new Date(agent.createdAt), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="link" size="sm">
                      <Link href={`/agents/${agent.id}`}>View</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

// ---------- Filter bar (inline — admin's filter shape differs from the
// agent's transactions filter, so we don't try to share the FilterBar
// component from /transactions) ----------

const AGENT_STATUS_OPTIONS: Array<{ value: AgentStatus; label: string }> = [
  { value: "active", label: "Active" },
  { value: "blocked", label: "Blocked" },
];

const KYC_STATUS_OPTIONS: Array<{ value: KycStatus; label: string }> = [
  { value: "approved", label: "Approved" },
  { value: "pending", label: "Pending" },
  { value: "rejected", label: "Rejected" },
];

function FilterBar({
  search,
  onSearchChange,
  statuses,
  onStatusesChange,
  kycStatuses,
  onKycStatusesChange,
  onClear,
  showClear,
}: {
  search: string;
  onSearchChange: (s: string) => void;
  statuses: ReadonlyArray<AgentStatus>;
  onStatusesChange: (next: ReadonlyArray<AgentStatus>) => void;
  kycStatuses: ReadonlyArray<KycStatus>;
  onKycStatusesChange: (next: ReadonlyArray<KycStatus>) => void;
  onClear: () => void;
  showClear: boolean;
}) {
  function toggleStatus(value: AgentStatus) {
    onStatusesChange(
      statuses.includes(value)
        ? statuses.filter((v) => v !== value)
        : [...statuses, value],
    );
  }
  function toggleKyc(value: KycStatus) {
    onKycStatusesChange(
      kycStatuses.includes(value)
        ? kycStatuses.filter((v) => v !== value)
        : [...kycStatuses, value],
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[180px] flex-1">
        <Search
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search name, email or phone…"
          className="pl-9"
        />
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline">
            <ListFilter className="mr-2 h-4 w-4" />
            {statuses.length === 0
              ? "Status: All"
              : `Status: ${statuses.length} selected`}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>Agent status</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {AGENT_STATUS_OPTIONS.map((opt) => (
            <DropdownMenuCheckboxItem
              key={opt.value}
              checked={statuses.includes(opt.value)}
              onCheckedChange={() => toggleStatus(opt.value)}
              onSelect={(e) => e.preventDefault()}
            >
              {opt.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline">
            <ShieldQuestion className="mr-2 h-4 w-4" />
            {kycStatuses.length === 0
              ? "KYC: All"
              : `KYC: ${kycStatuses.length} selected`}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>KYC status</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {KYC_STATUS_OPTIONS.map((opt) => (
            <DropdownMenuCheckboxItem
              key={opt.value}
              checked={kycStatuses.includes(opt.value)}
              onCheckedChange={() => toggleKyc(opt.value)}
              onSelect={(e) => e.preventDefault()}
            >
              {opt.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {showClear && (
        <Button
          type="button"
          variant="link"
          onClick={onClear}
          className="h-auto px-2 text-xs text-muted-foreground"
        >
          <X className="mr-1 h-3 w-3" />
          Clear filters
        </Button>
      )}
    </div>
  );
}

// ---------- Badges ----------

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
  const labels: Record<KycStatus, string> = {
    approved: "Approved",
    pending: "Pending",
    rejected: "Rejected",
  };
  return (
    <Badge
      variant="outline"
      className={cn("border-transparent text-xs", styles[status])}
    >
      {status === "approved" && <CheckCircle2 className="mr-1 h-3 w-3" />}
      {labels[status]}
    </Badge>
  );
}
