"use client";

import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
} from "lucide-react";
import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SortDir, TransactionSortKey } from "@/lib/api/transactions";
import { formatGmd } from "@/lib/currency/format";
import { maskPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { Transaction, TransactionStatus } from "@/types";

// One transaction row, with an optional `agentName` field that's populated
// for admin scope (joined server-side) and absent for agent scope.
export type TableTransaction = Transaction & {
  agentName?: string | null;
};

export interface TransactionTableSort {
  by: TransactionSortKey;
  dir: SortDir;
}

interface Props {
  scope: "agent" | "admin";
  data: ReadonlyArray<TableTransaction> | undefined;
  total: number;
  isPending: boolean;
  page: number;
  pageSize: number;
  sort: TransactionTableSort | null;
  onPageChange: (page: number) => void;
  onSortChange: (sort: TransactionTableSort | null) => void;
  onRowClick: (tx: TableTransaction) => void;
  onDownloadReceipt?: (tx: TableTransaction) => void;
}

export function TransactionTable({
  scope,
  data,
  total,
  isPending,
  page,
  pageSize,
  sort,
  onPageChange,
  onSortChange,
  onRowClick,
  onDownloadReceipt,
}: Props) {
  const columns = useMemo<ColumnDef<TableTransaction>[]>(
    () => buildColumns(scope, onDownloadReceipt),
    [scope, onDownloadReceipt],
  );

  // TanStack sorting state is an array of "column id, desc?"; we translate
  // to/from our simpler {by, dir} shape since the URL/API only needs one
  // sort column at a time.
  const sortingState: SortingState = sort
    ? [{ id: sort.by, desc: sort.dir === "desc" }]
    : [];

  const table = useReactTable({
    data: data ? [...data] : [],
    columns,
    state: { sorting: sortingState },
    manualSorting: true,
    manualPagination: true,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    onSortingChange: (updater) => {
      const next =
        typeof updater === "function" ? updater(sortingState) : updater;
      const head = next[0];
      if (!head) {
        onSortChange(null);
        return;
      }
      onSortChange({
        by: head.id as TransactionSortKey,
        dir: head.desc ? "desc" : "asc",
      });
    },
    getCoreRowModel: getCoreRowModel(),
  });

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <div className="space-y-4">
      {/* Desktop table */}
      <div className="hidden rounded-md border md:block">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isPending ? (
              renderSkeletonRows(columns.length)
            ) : table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center text-sm text-muted-foreground"
                >
                  No transactions match your filters.
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={() => onRowClick(row.original)}
                  className="cursor-pointer"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-2 md:hidden">
        {isPending ? (
          [0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-lg" />
          ))
        ) : !data || data.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            No transactions match your filters.
          </p>
        ) : (
          data.map((tx) => (
            <Card
              key={tx.id}
              onClick={() => onRowClick(tx)}
              className="cursor-pointer transition-colors hover:bg-accent/40"
            >
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    {maskPhone(tx.customerPhone, tx.countryCode)}
                  </span>
                  <span className="text-sm font-semibold">
                    {formatGmd(tx.amount)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{new Date(tx.createdAt).toLocaleString()}</span>
                  <StatusPill status={tx.status} />
                </div>
                {scope === "admin" && tx.agentName ? (
                  <p className="text-xs text-muted-foreground">
                    Agent: {tx.agentName}
                  </p>
                ) : null}
                <p className="font-mono text-[10px] text-muted-foreground">
                  {tx.referenceNumber}
                </p>
              </CardContent>
            </Card>
          ))
        )}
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
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(page + 1)}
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

// ---------- Column definitions ----------

function buildColumns(
  scope: "agent" | "admin",
  onDownloadReceipt?: (tx: TableTransaction) => void,
): ColumnDef<TableTransaction>[] {
  const cols: ColumnDef<TableTransaction>[] = [
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <SortHeader column={column}>Date / Time</SortHeader>
      ),
      cell: ({ row }) => (
        <span className="text-xs">
          {new Date(row.original.createdAt).toLocaleString()}
        </span>
      ),
      enableSorting: true,
    },
    {
      accessorKey: "referenceNumber",
      header: "Reference",
      cell: ({ row }) => (
        <code className="font-mono text-xs">
          {row.original.referenceNumber}
        </code>
      ),
      enableSorting: false,
    },
  ];

  if (scope === "admin") {
    cols.push({
      accessorKey: "agentName",
      header: "Agent",
      cell: ({ row }) => (
        <span className="text-xs">{row.original.agentName ?? "—"}</span>
      ),
      enableSorting: false,
    });
  }

  cols.push(
    {
      accessorKey: "customerPhone",
      header: "Customer",
      cell: ({ row }) => (
        <span className="text-xs">
          {maskPhone(row.original.customerPhone, row.original.countryCode)}
        </span>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "amount",
      header: ({ column }) => (
        <SortHeader column={column}>Amount</SortHeader>
      ),
      cell: ({ row }) => (
        <span className="font-mono text-xs">
          {formatGmd(row.original.amount)}
        </span>
      ),
      enableSorting: true,
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => (
        <span className="text-xs capitalize">
          {row.original.type.replace(/_/g, " ")}
        </span>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusPill status={row.original.status} />,
      enableSorting: false,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        onDownloadReceipt ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Download receipt"
            // stopPropagation so the row-click handler doesn't also fire
            onClick={(e) => {
              e.stopPropagation();
              onDownloadReceipt(row.original);
            }}
          >
            <Download className="h-4 w-4" />
          </Button>
        ) : null,
      enableSorting: false,
    },
  );

  return cols;
}

function SortHeader({
  column,
  children,
}: {
  column: Column<TableTransaction, unknown>;
  children: React.ReactNode;
}) {
  const sorted = column.getIsSorted();
  const indicator =
    sorted === "asc" ? (
      <ArrowUp className="h-3 w-3" />
    ) : sorted === "desc" ? (
      <ArrowDown className="h-3 w-3" />
    ) : (
      <ArrowUpDown className="h-3 w-3 opacity-50" />
    );
  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className="inline-flex items-center gap-1 text-xs hover:text-foreground"
    >
      {children}
      {indicator}
    </button>
  );
}

function renderSkeletonRows(columnCount: number) {
  return [0, 1, 2, 3, 4].map((rowIdx) => (
    <TableRow key={rowIdx}>
      {Array.from({ length: columnCount }).map((_, colIdx) => (
        <TableCell key={colIdx}>
          <Skeleton className="h-4 w-24" />
        </TableCell>
      ))}
    </TableRow>
  ));
}

const STATUS_STYLES: Record<
  TransactionStatus,
  { label: string; className: string }
> = {
  success: {
    label: "Success",
    className:
      "bg-green-600/15 text-green-700 dark:bg-green-500/20 dark:text-green-400",
  },
  failed: {
    label: "Failed",
    className: "bg-destructive/15 text-destructive",
  },
  pending: {
    label: "Pending",
    className:
      "bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400",
  },
};

function StatusPill({ status }: { status: TransactionStatus }) {
  const config = STATUS_STYLES[status];
  return (
    <Badge
      variant="outline"
      className={cn("border-transparent text-xs", config.className)}
    >
      {config.label}
    </Badge>
  );
}
