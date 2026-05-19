"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/toast";

import type { TableTransaction } from "@/components/shared/TransactionTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useForexRates } from "@/hooks/useForexRates";
import { useMyAgent } from "@/hooks/useMyAgent";
import { formatGmd, formatIndicative } from "@/lib/currency/format";
import { maskPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { TransactionStatus } from "@/types";

interface Props {
  transaction: TableTransaction | null;
  onClose: () => void;
}

export function TransactionDetailSheet({ transaction, onClose }: Props) {
  const agentQuery = useMyAgent();
  const forexQuery = useForexRates();
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    if (!transaction) return;
    if (!agentQuery.data) {
      toast.error("Couldn't read your account details for the receipt.");
      return;
    }
    setDownloading(true);
    try {
      // Lazy-imported so react-pdf stays out of the main bundle.
      const { downloadReceipt } = await import("@/lib/pdf/generate-receipt");
      await downloadReceipt({
        transaction,
        agent: agentQuery.data,
        customer: {
          // The transaction list endpoint doesn't return masked-customer
          // metadata, so we reconstruct the same display masks used
          // everywhere else from the raw phone fields.
          phone: `${transaction.countryCode}${transaction.customerPhone}`,
          masked: "Customer",
          maskedPhone: maskPhone(
            transaction.customerPhone,
            transaction.countryCode,
          ),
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
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Sheet
      open={transaction !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="right" className="w-full sm:max-w-md">
        {transaction && (
          <>
            <SheetHeader>
              <SheetTitle>Transaction details</SheetTitle>
              <SheetDescription className="font-mono text-xs">
                {transaction.referenceNumber}
              </SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-4 px-4 text-sm sm:px-6">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Amount</p>
                <p className="text-2xl font-semibold tracking-tight">
                  {formatGmd(transaction.amount)}
                </p>
                {forexQuery.data ? (
                  <p className="text-xs text-muted-foreground">
                    {formatIndicative(transaction.amount, forexQuery.data.rates)}
                  </p>
                ) : null}
              </div>

              <Separator />

              <Row label="Status">
                <StatusPill status={transaction.status} />
              </Row>
              <Row label="Type">
                <span className="capitalize">
                  {transaction.type.replace(/_/g, " ")}
                </span>
              </Row>
              <Row label="When">
                {new Date(transaction.createdAt).toLocaleString()}
              </Row>

              <Separator />

              <Row label="Customer">
                {maskPhone(
                  transaction.customerPhone,
                  transaction.countryCode,
                )}
              </Row>
              {transaction.agentName ? (
                <Row label="Agent">{transaction.agentName}</Row>
              ) : null}
              {transaction.failureReason ? (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Failure reason
                    </p>
                    <p className="text-sm">{transaction.failureReason}</p>
                  </div>
                </>
              ) : null}

              <Separator />

              <Button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="w-full"
              >
                <Download className="mr-2 h-4 w-4" />
                {downloading ? "Generating PDF…" : "Download Receipt PDF"}
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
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
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-right text-sm">{children}</span>
    </div>
  );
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
  const c = STATUS_STYLES[status];
  return (
    <Badge variant="outline" className={cn("border-transparent text-xs", c.className)}>
      {c.label}
    </Badge>
  );
}
