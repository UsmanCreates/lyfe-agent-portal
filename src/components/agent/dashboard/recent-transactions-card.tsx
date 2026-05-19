"use client";

import { formatDistanceToNow } from "date-fns";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatGmd } from "@/lib/currency/format";
import { cn } from "@/lib/utils";
import type { Transaction, TransactionStatus } from "@/types";

// Show the customer's country code + the first two digits + the last two,
// masking the middle out (e.g. +220 77** *45). Designed to be enough for
// the agent to recognise the customer in a glance without exposing the
// full number to anyone over their shoulder.
function maskPhone(phone: string, countryCode: string): string {
  if (phone.length < 5) return `${countryCode} ${phone}`;
  return `${countryCode} ${phone.slice(0, 2)}** *${phone.slice(-2)}`;
}

const STATUS_STYLES: Record<TransactionStatus, { label: string; className: string }> =
  {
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

interface Props {
  transactions: Transaction[] | undefined;
  isPending: boolean;
  isError: boolean;
}

export function RecentTransactionsCard({
  transactions,
  isPending,
  isError,
}: Props) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base">Recent Transactions</CardTitle>
        <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
          <Link href="/transactions">
            View all
            <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : isError ? (
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load transactions.
          </p>
        ) : !transactions || transactions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No transactions yet.</p>
        ) : (
          <ul className="divide-y">
            {transactions.map((tx) => (
              <TransactionRow key={tx.id} tx={tx} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function TransactionRow({ tx }: { tx: Transaction }) {
  return (
    <li className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {maskPhone(tx.customerPhone, tx.countryCode)}
        </p>
        <p className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(tx.createdAt), { addSuffix: true })}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1 text-right">
        <p className="text-sm font-medium">{formatGmd(tx.amount)}</p>
        <StatusPill status={tx.status} />
      </div>
    </li>
  );
}
