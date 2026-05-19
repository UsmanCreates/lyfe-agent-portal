"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useForexRates } from "@/hooks/useForexRates";
import { useMyAgent } from "@/hooks/useMyAgent";
import { formatGmd, formatIndicative } from "@/lib/currency/format";
import type { CustomerLookup } from "@/types";

interface Props {
  customer: CustomerLookup;
  amountMinor: number;
  onBack: () => void;
  onConfirm: () => void;
}

export function ConfirmStep({
  customer,
  amountMinor,
  onBack,
  onConfirm,
}: Props) {
  const agentQuery = useMyAgent();
  const forexQuery = useForexRates();
  const floatBefore = agentQuery.data?.floatBalance ?? null;
  const floatAfter = floatBefore != null ? floatBefore - amountMinor : null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Confirm deposit</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Row label="Customer" value={customer.masked} />
          <Row label="Phone" value={customer.maskedPhone} />
          <Separator />
          <div>
            <p className="text-xs text-muted-foreground">Amount</p>
            <p className="text-3xl font-bold tracking-tight">
              {formatGmd(amountMinor)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {forexQuery.data
                ? formatIndicative(amountMinor, forexQuery.data.rates)
                : "Loading rates…"}
            </p>
          </div>
          <Separator />
          <Row
            label="Float before"
            value={floatBefore != null ? formatGmd(floatBefore) : "—"}
          />
          <Row
            label="Float after"
            value={floatAfter != null ? formatGmd(floatAfter) : "—"}
            // Make the after-state pop so it's easy to sanity-check.
            valueClassName="font-semibold"
          />
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <Button variant="outline" onClick={onBack} className="sm:min-w-32">
          Cancel
        </Button>
        <Button onClick={onConfirm} size="lg" className="sm:min-w-48">
          Confirm Deposit
        </Button>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={valueClassName ?? "text-sm"}>{value}</span>
    </div>
  );
}
