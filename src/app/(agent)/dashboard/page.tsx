"use client";

import { isToday, subDays } from "date-fns";
import { useMemo } from "react";

import { AccountStatusCard } from "@/components/agent/dashboard/account-status-card";
import { FloatBalanceCard } from "@/components/agent/dashboard/float-balance-card";
import { NewDepositCta } from "@/components/agent/dashboard/new-deposit-cta";
import { PeriodStatsCard } from "@/components/agent/dashboard/period-stats-card";
import { RecentTransactionsCard } from "@/components/agent/dashboard/recent-transactions-card";
import { useMyTransactions } from "@/hooks/useMyTransactions";
import type { Transaction } from "@/types";

interface PeriodStats {
  count: number;
  sum: number;
}

interface DashboardStats {
  today: PeriodStats;
  week: PeriodStats;
}

// We count and sum only successful transactions. Failed ones never moved
// money; pending ones might roll back. Including either would give the
// agent a misleading "money handled today" total.
function computeStats(transactions: ReadonlyArray<Transaction>): DashboardStats {
  const weekAgo = subDays(new Date(), 7);
  let todayCount = 0;
  let todaySum = 0;
  let weekCount = 0;
  let weekSum = 0;
  for (const tx of transactions) {
    if (tx.status !== "success") continue;
    const d = new Date(tx.createdAt);
    if (isToday(d)) {
      todayCount += 1;
      todaySum += tx.amount;
    }
    if (d >= weekAgo) {
      weekCount += 1;
      weekSum += tx.amount;
    }
  }
  return {
    today: { count: todayCount, sum: todaySum },
    week: { count: weekCount, sum: weekSum },
  };
}

export default function AgentDashboardPage() {
  // One fetch powers three things on this page: today's stats, this-week
  // stats, and the recent-transactions list. Fetching 100 covers the
  // current mock corpus comfortably; the real backend will likely ship
  // a dedicated /dashboard/summary endpoint that we'll swap in here.
  // Generous page size so today/week stats can be computed off a single
  // fetch. The real backend will eventually ship a /dashboard/summary
  // endpoint and we'll narrow this back down.
  const txQuery = useMyTransactions({ pageSize: 100 });
  const stats = useMemo(
    () => (txQuery.data ? computeStats(txQuery.data.items) : null),
    [txQuery.data],
  );
  const recent = txQuery.data?.items.slice(0, 5);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <FloatBalanceCard />
        <PeriodStatsCard
          title="Today's Deposits"
          count={stats?.today.count}
          sumMinor={stats?.today.sum}
          isPending={txQuery.isPending}
        />
        <PeriodStatsCard
          title="This Week"
          count={stats?.week.count}
          sumMinor={stats?.week.sum}
          isPending={txQuery.isPending}
        />
      </div>

      <NewDepositCta />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecentTransactionsCard
            transactions={recent}
            isPending={txQuery.isPending}
            isError={txQuery.isError}
          />
        </div>
        <AccountStatusCard />
      </div>
    </div>
  );
}
