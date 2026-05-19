"use client";

import { useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import {
  CalendarIcon,
  ChevronDown,
  ChevronRight,
  Download,
  ListFilter,
  Search,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { toast } from "@/lib/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listAuditLog } from "@/lib/api/admin";
import {
  AUDIT_ACTION_OPTIONS,
  labelForAuditAction,
} from "@/lib/audit-actions";
import { buildCsv, downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { ApiError, type AuditLogEntry, type Role } from "@/types";

const PAGE_SIZE = 50;
const EXPORT_PAGE_SIZE = 10_000;

function defaultDateRange(): DateRange {
  const now = new Date();
  return { from: subDays(now, 30), to: now };
}

type ActorRoleFilter = Role | "any";

interface Filters {
  search: string;
  dateRange: DateRange;
  actions: ReadonlyArray<string>;
  actorRole: ActorRoleFilter;
}

function buildParams(filters: Filters, page: number) {
  return {
    page,
    pageSize: PAGE_SIZE,
    from: filters.dateRange.from?.toISOString(),
    // Push end date to 23:59:59 so the user's chosen "to" day is inclusive.
    to: filters.dateRange.to
      ? new Date(
          filters.dateRange.to.getFullYear(),
          filters.dateRange.to.getMonth(),
          filters.dateRange.to.getDate(),
          23,
          59,
          59,
          999,
        ).toISOString()
      : undefined,
    actions: filters.actions.length ? filters.actions : undefined,
    actorRole: filters.actorRole === "any" ? undefined : filters.actorRole,
    search: filters.search.trim() || undefined,
  };
}

export default function AdminAuditLogPage() {
  const [filters, setFilters] = useState<Filters>({
    search: "",
    dateRange: defaultDateRange(),
    actions: [],
    actorRole: "any",
  });
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const params = useMemo(() => buildParams(filters, page), [filters, page]);

  const query = useQuery({
    queryKey: ["admin", "audit", params],
    queryFn: () => listAuditLog(params),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  function setFiltersResettingPage(updater: (f: Filters) => Filters) {
    setFilters((f) => updater(f));
    setPage(1);
  }

  function handleClear() {
    setFilters({
      search: "",
      dateRange: defaultDateRange(),
      actions: [],
      actorRole: "any",
    });
    setPage(1);
  }

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const total = query.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const first = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(page * PAGE_SIZE, total);

  const filtered = isFiltered(filters);

  async function handleExport() {
    setExporting(true);
    try {
      const all = await listAuditLog({
        ...buildParams(filters, 1),
        pageSize: EXPORT_PAGE_SIZE,
      });
      const csv = buildCsv(
        ["Timestamp", "Actor ID", "Actor name", "Actor role", "Action", "Target type", "Target ID", "Metadata"],
        all.items,
        (e) => [
          e.timestamp,
          e.actorId,
          e.actorName ?? "",
          e.actorRole,
          e.action,
          e.targetType,
          e.targetId,
          e.metadata ? JSON.stringify(e.metadata) : "",
        ],
      );
      const day = new Date().toISOString().slice(0, 10);
      downloadCsv(csv, `lyfe-audit-${day}.csv`);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Couldn't export the audit log.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
        <p className="text-sm text-muted-foreground">
          Every privileged action and successful deposit, in chronological
          order.
        </p>
      </header>

      <FilterBar
        filters={filters}
        onChange={setFiltersResettingPage}
        onClear={handleClear}
        onExport={handleExport}
        exporting={exporting}
        isFiltered={filtered}
      />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>Timestamp</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Target</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isPending ? (
              renderSkeleton(5)
            ) : !query.data || query.data.items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="h-32 text-center text-sm text-muted-foreground"
                >
                  No entries match your filters.
                </TableCell>
              </TableRow>
            ) : (
              query.data.items.map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  expanded={expanded.has(entry.id)}
                  onToggle={() => toggleExpanded(entry.id)}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {total > 0 && (
        <div className="flex flex-col-reverse items-start justify-between gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <span>
            Showing {first}–{last} of {total}
          </span>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline">
              Page {page} of {pageCount}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page + 1)}
              disabled={page >= pageCount}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function isFiltered(filters: Filters): boolean {
  if (filters.search.trim()) return true;
  if (filters.actions.length > 0) return true;
  if (filters.actorRole !== "any") return true;
  const def = defaultDateRange();
  const ymd = (d?: Date) => (d ? d.toISOString().slice(0, 10) : "");
  if (
    ymd(filters.dateRange.from) !== ymd(def.from) ||
    ymd(filters.dateRange.to) !== ymd(def.to)
  ) {
    return true;
  }
  return false;
}

function renderSkeleton(rows: number) {
  return Array.from({ length: rows }).map((_, i) => (
    <TableRow key={i}>
      {Array.from({ length: 5 }).map((__, j) => (
        <TableCell key={j}>
          <Skeleton className="h-4 w-24" />
        </TableCell>
      ))}
    </TableRow>
  ));
}

// ---------- Filter bar ----------

function FilterBar({
  filters,
  onChange,
  onClear,
  onExport,
  exporting,
  isFiltered,
}: {
  filters: Filters;
  onChange: (updater: (f: Filters) => Filters) => void;
  onClear: () => void;
  onExport: () => void;
  exporting: boolean;
  isFiltered: boolean;
}) {
  function toggleAction(value: string) {
    onChange((f) => ({
      ...f,
      actions: f.actions.includes(value)
        ? f.actions.filter((v) => v !== value)
        : [...f.actions, value],
    }));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[180px] flex-1">
        <Search
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          value={filters.search}
          onChange={(e) =>
            onChange((f) => ({ ...f, search: e.target.value }))
          }
          placeholder="Target ID, action, or metadata…"
          className="pl-9"
        />
      </div>

      <Select
        value={filters.actorRole}
        onValueChange={(v) =>
          onChange((f) => ({ ...f, actorRole: v as ActorRoleFilter }))
        }
      >
        <SelectTrigger className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="any">Any role</SelectItem>
          <SelectItem value="agent">Agent</SelectItem>
          <SelectItem value="super_admin">Super admin</SelectItem>
        </SelectContent>
      </Select>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline">
            <ListFilter className="mr-2 h-4 w-4" />
            {filters.actions.length === 0
              ? "Action: All"
              : `Action: ${filters.actions.length} selected`}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
          <DropdownMenuLabel>Filter actions</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {AUDIT_ACTION_OPTIONS.map((opt) => (
            <DropdownMenuCheckboxItem
              key={opt.value}
              checked={filters.actions.includes(opt.value)}
              onCheckedChange={() => toggleAction(opt.value)}
              onSelect={(e) => e.preventDefault()}
            >
              {opt.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DateRangeButton
        value={filters.dateRange}
        onChange={(next) =>
          onChange((f) => ({ ...f, dateRange: next }))
        }
      />

      <Button
        type="button"
        variant="outline"
        onClick={onExport}
        disabled={exporting}
      >
        <Download className="mr-2 h-4 w-4" />
        {exporting ? "Exporting…" : "Export CSV"}
      </Button>

      {isFiltered && (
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

function DateRangeButton({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (next: DateRange) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "min-w-[200px] justify-start font-normal",
            !value.from && "text-muted-foreground",
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {value.from ? (
            value.to ? (
              <>
                {format(value.from, "MMM d, yyyy")} – {format(value.to, "MMM d, yyyy")}
              </>
            ) : (
              <>
                {format(value.from, "MMM d, yyyy")} – …
              </>
            )
          ) : (
            "Pick a date range"
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          selected={value}
          onSelect={(next) =>
            onChange(next ?? { from: undefined, to: undefined })
          }
          numberOfMonths={2}
          captionLayout="dropdown"
        />
      </PopoverContent>
    </Popover>
  );
}

// ---------- Row ----------

function EntryRow({
  entry,
  expanded,
  onToggle,
}: {
  entry: AuditLogEntry;
  expanded: boolean;
  onToggle: () => void;
}) {
  const hasMetadata = entry.metadata && Object.keys(entry.metadata).length > 0;
  return (
    <>
      <TableRow>
        <TableCell className="p-2">
          {hasMetadata ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={onToggle}
              aria-label={expanded ? "Collapse metadata" : "Expand metadata"}
              aria-expanded={expanded}
            >
              {expanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </Button>
          ) : null}
        </TableCell>
        <TableCell className="font-mono text-xs">
          {format(new Date(entry.timestamp), "yyyy-MM-dd HH:mm:ss")}
        </TableCell>
        <TableCell>
          <div className="flex flex-col text-sm">
            <span className="font-medium">
              {entry.actorName ?? entry.actorId}
            </span>
            <span className="text-xs text-muted-foreground">
              {entry.actorRole === "agent" ? "Agent" : "Super admin"}
            </span>
          </div>
        </TableCell>
        <TableCell>
          <Badge variant="outline" className="text-xs">
            {labelForAuditAction(entry.action)}
          </Badge>
        </TableCell>
        <TableCell className="text-sm">
          <span className="text-xs text-muted-foreground">
            {entry.targetType}
          </span>
          <code className="ml-2 font-mono text-xs">{maskId(entry.targetId)}</code>
        </TableCell>
      </TableRow>
      {expanded && hasMetadata ? (
        <TableRow>
          <TableCell />
          <TableCell colSpan={4} className="bg-muted/30 p-3">
            <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs">
              {JSON.stringify(entry.metadata, null, 2)}
            </pre>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  );
}

// Masking pattern for the target id column. Long ids (like the seeded
// invite tokens) get a head + tail so the column doesn't blow up the row
// width; short ids pass through unchanged.
function maskId(id: string): string {
  if (id.length <= 16) return id;
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}
