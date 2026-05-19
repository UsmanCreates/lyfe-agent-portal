"use client";

import { XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatGmd } from "@/lib/currency/format";
import type { CustomerLookup } from "@/types";

interface Props {
  customer: CustomerLookup;
  amountMinor: number;
  message: string;
  code?: string;
  // The reference an operator can quote to support when reporting this
  // failure. We synthesise one from the timestamp + customer phone tail
  // because no backend tx id exists for a failed deposit.
  supportRef: string;
  onRetry: () => void;
  onCancel: () => void;
}

export function ErrorScreen({
  customer,
  amountMinor,
  message,
  code,
  supportRef,
  onRetry,
  onCancel,
}: Props) {
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col items-center gap-3 pt-8 text-center">
          <div className="rounded-full bg-destructive/10 p-3">
            <XCircle className="h-10 w-10 text-destructive" aria-hidden />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">
            Deposit failed
          </h2>
          <p className="max-w-md text-sm text-muted-foreground">{message}</p>
          {code && (
            <p className="font-mono text-xs text-muted-foreground">
              ({code})
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 pt-6 text-sm">
          <Row label="Customer" value={customer.masked} />
          <Row label="Phone" value={customer.maskedPhone} />
          <Row label="Amount" value={formatGmd(amountMinor)} />
          <Separator />
          <Row label="Support reference" value={supportRef} valueMono />
          <p className="pt-1 text-xs text-muted-foreground">
            Share this reference with Lyfe support if you need help resolving
            this transaction.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onRetry}>Try again</Button>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  valueMono,
}: {
  label: string;
  value: string;
  valueMono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className={valueMono ? "font-mono text-xs" : ""}>{value}</span>
    </div>
  );
}
