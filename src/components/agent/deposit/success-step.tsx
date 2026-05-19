"use client";

import { CheckCircle2, Download, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "@/lib/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useForexRates } from "@/hooks/useForexRates";
import { useMyAgent } from "@/hooks/useMyAgent";
import { formatGmd, formatIndicative } from "@/lib/currency/format";
import type { CustomerLookup, Transaction } from "@/types";

interface Props {
  transaction: Transaction;
  customer: CustomerLookup;
  onNewDeposit: () => void;
}

export function SuccessStep({ transaction, customer, onNewDeposit }: Props) {
  const agentQuery = useMyAgent();
  const forexQuery = useForexRates();
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    if (!agentQuery.data) {
      toast.error("Couldn't read your account details for the receipt.");
      return;
    }
    setDownloading(true);
    try {
      // Lazy-loaded — @react-pdf/renderer is a heavy bundle we only need
      // when the user actually asks for a receipt.
      const { downloadReceipt } = await import("@/lib/pdf/generate-receipt");
      await downloadReceipt({
        transaction,
        agent: agentQuery.data,
        customer,
        rates: forexQuery.data?.rates ?? {},
      });
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `Couldn't generate the receipt: ${err.message}`
          : "Couldn't generate the receipt.",
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col items-center gap-3 pt-8 text-center">
          <div className="rounded-full bg-green-600/10 p-3 dark:bg-green-500/15">
            <CheckCircle2
              className="h-10 w-10 text-green-600 dark:text-green-400"
              aria-hidden
            />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">
            Deposit Successful
          </h2>
          <p className="font-mono text-sm text-muted-foreground">
            {transaction.referenceNumber}
          </p>
          <Badge
            variant="outline"
            className="border-transparent bg-green-600/15 text-green-700 dark:bg-green-500/20 dark:text-green-400"
          >
            Success
          </Badge>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6 text-sm">
          <Row label="Amount">
            <span className="text-lg font-semibold">
              {formatGmd(transaction.amount)}
            </span>
          </Row>
          {forexQuery.data && (
            <Row label="Indicative">
              <span className="text-xs text-muted-foreground">
                {formatIndicative(transaction.amount, forexQuery.data.rates)}
              </span>
            </Row>
          )}
          <Separator />
          <Row label="Customer">{customer.masked}</Row>
          <Row label="Phone">{customer.maskedPhone}</Row>
          <Row label="When">
            {new Date(transaction.createdAt).toLocaleString()}
          </Row>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <Button
          variant="outline"
          onClick={handleDownload}
          disabled={downloading}
        >
          <Download className="mr-2 h-4 w-4" />
          {downloading ? "Generating PDF…" : "Download Receipt (PDF)"}
        </Button>
        <Button onClick={onNewDeposit}>
          <Plus className="mr-2 h-4 w-4" />
          New Deposit
        </Button>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        <Link
          href="/transactions"
          className="font-medium hover:underline"
        >
          View in history
        </Link>
      </p>
    </div>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}
