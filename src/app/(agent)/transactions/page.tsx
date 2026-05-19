"use client";

import { useQuery } from "@tanstack/react-query";
import { subDays } from "date-fns";
import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { toast } from "@/lib/toast";

import { FilterBar } from "@/components/agent/transactions/filter-bar";
import { TransactionDetailSheet } from "@/components/agent/transactions/transaction-detail-sheet";
import {
  TransactionTable,
  type TableTransaction,
  type TransactionTableSort,
} from "@/components/shared/TransactionTable";
import { useMyAgent } from "@/hooks/useMyAgent";
import { useForexRates } from "@/hooks/useForexRates";
import {
  listMyTransactions,
  type ListMyTransactionsParams,
} from "@/lib/api/transactions";
import { buildCsv, downloadCsv } from "@/lib/csv";
import { maskPhone } from "@/lib/phone";
import { ApiError, type TransactionStatus } from "@/types";

const PAGE_SIZE = 25;
// Pulled in one shot for "Export CSV". The mock corpus is tiny; in
// production this becomes a server-streamed endpoint.
const EXPORT_PAGE_SIZE = 10_000;

// Default date range: last 30 days, inclusive of today.
function defaultDateRange(): DateRange {
  const now = new Date();
  return { from: subDays(now, 30), to: now };
}

interface Filters {
  search: string;
  dateRange: DateRange;
  statuses: ReadonlyArray<TransactionStatus>;
}

const DEFAULT_SORT: TransactionTableSort = { by: "createdAt", dir: "desc" };

function isFiltered(filters: Filters): boolean {
  if (filters.search.trim()) return true;
  if (filters.statuses.length > 0) return true;
  // The default range is "last 30 days"; treat anything else (or cleared)
  // as a filter. We compare day-precision to avoid millisecond drift.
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

function buildParams(
  filters: Filters,
  sort: TransactionTableSort,
  page: number,
  pageSize: number,
): ListMyTransactionsParams {
  return {
    page,
    pageSize,
    from: filters.dateRange.from?.toISOString(),
    // Push `to` to the end of the day so the user-selected end date is
    // inclusive of transactions that landed that evening.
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
    status: filters.statuses.length ? [...filters.statuses] : undefined,
    search: filters.search.trim() || undefined,
    sortBy: sort.by,
    sortDir: sort.dir,
  };
}

export default function TransactionsPage() {
  const agentQuery = useMyAgent();
  const forexQuery = useForexRates();

  const [filters, setFilters] = useState<Filters>({
    search: "",
    dateRange: defaultDateRange(),
    statuses: [],
  });
  const [sort, setSort] = useState<TransactionTableSort>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState<TableTransaction | null>(null);
  const [exporting, setExporting] = useState(false);

  // Single source of truth for the request payload. useMemo keeps the
  // React Query key stable when nothing changed.
  const params = useMemo(
    () => buildParams(filters, sort, page, PAGE_SIZE),
    [filters, sort, page],
  );

  const txQuery = useQuery({
    queryKey: ["transactions", "me", params],
    queryFn: () => listMyTransactions(params),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  // Any time a filter or sort changes, reset to page 1. We do this in a
  // wrapper so the page state is always coherent with the request.
  function setFiltersResettingPage(updater: (f: Filters) => Filters) {
    setFilters((f) => updater(f));
    setPage(1);
  }
  function setSortResettingPage(next: TransactionTableSort | null) {
    setSort(next ?? DEFAULT_SORT);
    setPage(1);
  }

  function handleClear() {
    setFilters({
      search: "",
      dateRange: defaultDateRange(),
      statuses: [],
    });
    setPage(1);
  }

  async function handleExport() {
    setExporting(true);
    try {
      // Fetch the whole filtered set in one shot, then build the CSV
      // client-side. For the mock dataset this is fine; the real backend
      // gets a /transactions/export endpoint later.
      const all = await listMyTransactions(
        buildParams(filters, sort, 1, EXPORT_PAGE_SIZE),
      );
      const csv = buildCsv(
        [
          "Date / Time",
          "Reference",
          "Customer",
          "Amount (GMD minor)",
          "Currency",
          "Type",
          "Status",
        ],
        all.items,
        (tx) => [
          new Date(tx.createdAt).toISOString(),
          tx.referenceNumber,
          maskPhone(tx.customerPhone, tx.countryCode),
          tx.amount,
          tx.currency,
          tx.type,
          tx.status,
        ],
      );
      const now = new Date().toISOString().slice(0, 10);
      downloadCsv(csv, `lyfe-transactions-${now}.csv`);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn't generate the export. Try again.",
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleDownloadReceipt(tx: TableTransaction) {
    if (!agentQuery.data) {
      toast.error("Couldn't read your account details for the receipt.");
      return;
    }
    try {
      const { downloadReceipt } = await import("@/lib/pdf/generate-receipt");
      await downloadReceipt({
        transaction: tx,
        agent: agentQuery.data,
        customer: {
          phone: `${tx.countryCode}${tx.customerPhone}`,
          masked: "Customer",
          maskedPhone: maskPhone(tx.customerPhone, tx.countryCode),
          walletStatus: "active",
        },
        rates: forexQuery.data?.rates ?? {},
      });
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `Couldn't generate the receipt: ${err.message}`
          : "Couldn't generate the receipt.",
      );
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
        <p className="text-sm text-muted-foreground">
          Review every deposit you&apos;ve processed.
        </p>
      </header>

      <FilterBar
        search={filters.search}
        onSearchChange={(s) =>
          setFiltersResettingPage((f) => ({ ...f, search: s }))
        }
        dateRange={filters.dateRange}
        onDateRangeChange={(next) =>
          setFiltersResettingPage((f) => ({ ...f, dateRange: next }))
        }
        statuses={filters.statuses}
        onStatusesChange={(next) =>
          setFiltersResettingPage((f) => ({ ...f, statuses: next }))
        }
        onExport={handleExport}
        onClear={handleClear}
        isExporting={exporting}
        isFiltered={isFiltered(filters)}
      />

      <TransactionTable
        scope="agent"
        data={txQuery.data?.items}
        total={txQuery.data?.total ?? 0}
        isPending={txQuery.isPending}
        page={page}
        pageSize={PAGE_SIZE}
        sort={sort}
        onPageChange={setPage}
        onSortChange={setSortResettingPage}
        onRowClick={setSelectedTx}
        onDownloadReceipt={handleDownloadReceipt}
      />

      <TransactionDetailSheet
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </div>
  );
}
