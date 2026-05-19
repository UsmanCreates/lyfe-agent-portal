"use client";

import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminOverview } from "@/lib/api/admin";
import { formatGmd } from "@/lib/currency/format";
import type { AdminOverview, AuditLogEntry } from "@/types";

export default function AdminOverviewPage() {
  const query = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: getAdminOverview,
    staleTime: 30_000,
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
      </header>

      {/* Stat tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total agents"
          value={query.data ? query.data.agents.total.toString() : null}
          hint={
            query.data
              ? `${query.data.agents.active} active · ${query.data.agents.blocked} blocked`
              : undefined
          }
        />
        <StatCard
          label="Active agents"
          value={query.data ? query.data.agents.active.toString() : null}
        />
        <StatCard
          label="Total float"
          value={query.data ? formatGmd(query.data.float.totalMinor) : null}
          hint="Across every active agent"
        />
        <StatCard
          label="Today's volume"
          value={query.data ? formatGmd(query.data.today.totalMinor) : null}
          hint={
            query.data
              ? `${query.data.today.count} successful deposits`
              : undefined
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DailyVolumeChart data={query.data} isPending={query.isPending} />
        <TopAgentsChart data={query.data} isPending={query.isPending} />
      </div>

      <RecentActivityCard
        entries={query.data?.recentActivity}
        isPending={query.isPending}
      />
    </div>
  );
}

// ---------- Stat tile ----------

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | null;
  hint?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {value == null ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <p className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {value}
          </p>
        )}
        {hint ? (
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

// ---------- Daily volume ----------

function DailyVolumeChart({
  data,
  isPending,
}: {
  data: AdminOverview | undefined;
  isPending: boolean;
}) {
  // Pre-convert to major units for the y axis labels — Recharts handles
  // any numeric scale, but the legend reads naturally when it's in GMD.
  const series =
    data?.dailyVolume.map((d) => ({
      date: d.date.slice(5), // "MM-DD"
      gmd: d.totalMinor / 100,
      count: d.count,
    })) ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Daily volume (last 30 days)</CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        {isPending ? (
          <Skeleton className="h-full w-full" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
              />
              <XAxis
                dataKey="date"
                stroke="hsl(var(--muted-foreground))"
                fontSize={11}
              />
              <YAxis
                stroke="hsl(var(--muted-foreground))"
                fontSize={11}
                width={50}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 6,
                  fontSize: 12,
                }}
                formatter={(value) =>
                  formatGmd(Math.round(Number(value) * 100))
                }
                labelFormatter={(label) => `Day: ${String(label)}`}
              />
              <Line
                type="monotone"
                dataKey="gmd"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Top agents ----------

function TopAgentsChart({
  data,
  isPending,
}: {
  data: AdminOverview | undefined;
  isPending: boolean;
}) {
  const series =
    data?.topAgents.map((a) => ({
      // Show first name only on the y-axis — the full name shows in the
      // tooltip — so the bar labels don't get truncated.
      label: a.agentName.split(/\s+/)[0],
      fullName: a.agentName,
      gmd: a.totalMinor / 100,
      count: a.count,
    })) ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Top agents this month (by volume)
        </CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        {isPending ? (
          <Skeleton className="h-full w-full" />
        ) : series.length === 0 ? (
          <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No transactions this month yet.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series} layout="vertical">
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
              />
              <XAxis
                type="number"
                stroke="hsl(var(--muted-foreground))"
                fontSize={11}
              />
              <YAxis
                dataKey="label"
                type="category"
                stroke="hsl(var(--muted-foreground))"
                fontSize={11}
                width={80}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 6,
                  fontSize: 12,
                }}
                formatter={(value) =>
                  formatGmd(Math.round(Number(value) * 100))
                }
                labelFormatter={(_label, payload) => {
                  const row = payload?.[0]?.payload as
                    | { fullName?: string }
                    | undefined;
                  return row?.fullName ?? "";
                }}
              />
              <Bar
                dataKey="gmd"
                fill="hsl(var(--primary))"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Recent activity ----------

function RecentActivityCard({
  entries,
  isPending,
}: {
  entries: ReadonlyArray<AuditLogEntry> | undefined;
  isPending: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent activity</CardTitle>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : !entries || entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity yet.</p>
        ) : (
          <ul className="divide-y">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-start gap-3 py-2 text-sm">
                <span className="font-mono text-xs text-muted-foreground">
                  {entry.action}
                </span>
                <span className="flex-1 truncate text-xs text-muted-foreground">
                  {entry.actorRole} {entry.actorId} → {entry.targetType}{" "}
                  {entry.targetId}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(entry.timestamp), {
                    addSuffix: true,
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
