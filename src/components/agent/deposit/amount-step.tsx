"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useForexRates } from "@/hooks/useForexRates";
import { useMyAgent } from "@/hooks/useMyAgent";
import { COUNTRY } from "@/lib/countries";
import { formatGmd } from "@/lib/currency/format";
import { cn } from "@/lib/utils";
import type { CustomerLookup } from "@/types";

const QUICK_ADD_GMD: ReadonlyArray<number> = [100, 500, 1000, 5000];

interface Props {
  customer: CustomerLookup;
  onBack: () => void;
  onContinue: (amountMinor: number) => void;
}

export function AmountStep({ customer, onBack, onContinue }: Props) {
  const agentQuery = useMyAgent();
  const forexQuery = useForexRates();
  // The input is the source of truth for what the user typed. We derive
  // `amountMinor` from it on every render — keeping the two in sync via
  // two pieces of state would invite drift.
  const [input, setInput] = useState<string>("");
  const amountMinor = parseAmount(input);

  const floatBalance = agentQuery.data?.floatBalance ?? null;
  const validation = validateAmount(amountMinor, floatBalance);

  function handleInputChange(next: string) {
    // Allow only digits + optional decimal with up to 2 dp.
    const cleaned = next.replace(/,/g, "");
    if (cleaned === "" || /^\d+(\.\d{0,2})?$/.test(cleaned)) {
      setInput(cleaned);
    }
  }

  function applyQuickAdd(gmdMajor: number) {
    const current = amountMinor ?? 0;
    const next = current + gmdMajor * 100;
    setInput((next / 100).toFixed(2));
  }

  return (
    <div className="space-y-4">
      {/* Compact customer reminder so the agent knows who they're funding */}
      <Card>
        <CardContent className="flex items-center justify-between pt-6">
          <div>
            <p className="text-xs text-muted-foreground">Customer</p>
            <p className="text-sm font-medium">{customer.masked}</p>
            <p className="text-xs text-muted-foreground">
              {customer.maskedPhone}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onBack}>
            Change
          </Button>
        </CardContent>
      </Card>

      {/* Amount input — big and prominent. The GMD prefix is rendered as a
          static span next to the input so it never gets focus or selection,
          but visually reads as part of the field. */}
      <Card>
        <CardContent className="space-y-4 pt-6">
          <label htmlFor="amount-input" className="text-xs text-muted-foreground">
            Deposit amount
          </label>
          <div className="flex items-baseline gap-3 border-b pb-3">
            <span className="text-2xl font-semibold text-muted-foreground">
              GMD
            </span>
            <input
              id="amount-input"
              type="text"
              inputMode="decimal"
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="0.00"
              autoFocus
              className="w-full bg-transparent text-4xl font-bold tracking-tight focus:outline-none sm:text-5xl"
            />
          </div>

          <p className="text-xs text-muted-foreground">
            {amountMinor != null
              ? formatUsdIndicative(amountMinor, forexQuery.data?.rates)
              : "Enter an amount to see the USD equivalent."}
          </p>

          <div className="flex flex-wrap gap-2">
            {QUICK_ADD_GMD.map((amount) => (
              <Button
                key={amount}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyQuickAdd(amount)}
              >
                +{amount.toLocaleString()}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Float balance & validation hints */}
      <Card>
        <CardContent className="space-y-2 pt-6 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Your float balance</span>
            <span className="font-medium">
              {floatBalance != null ? (
                formatGmd(floatBalance)
              ) : (
                <Skeleton className="inline-block h-4 w-20" />
              )}
            </span>
          </div>
          {validation && (
            <div
              className={cn(
                "rounded-md border p-3 text-sm",
                validation.severity === "warn"
                  ? "border-amber-500/40 bg-amber-500/10"
                  : "border-destructive/40 bg-destructive/10 text-destructive",
              )}
            >
              {validation.message}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between gap-3">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button
          onClick={() => amountMinor != null && onContinue(amountMinor)}
          disabled={!!validation || amountMinor == null}
        >
          Continue
        </Button>
      </div>
    </div>
  );
}

// ---------- helpers ----------

function parseAmount(value: string): number | null {
  if (!value) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const major = Number(value);
  if (!Number.isFinite(major) || major <= 0) return null;
  return Math.round(major * 100);
}

interface ValidationIssue {
  severity: "warn" | "error";
  message: string;
}

function validateAmount(
  amountMinor: number | null,
  floatBalance: number | null,
): ValidationIssue | null {
  if (amountMinor == null) return null;
  if (amountMinor < COUNTRY.transactionLimits.min) {
    return {
      severity: "error",
      message: `Minimum deposit is ${formatGmd(COUNTRY.transactionLimits.min)}.`,
    };
  }
  if (amountMinor > COUNTRY.transactionLimits.max) {
    return {
      severity: "error",
      message: `Maximum deposit is ${formatGmd(COUNTRY.transactionLimits.max)} per transaction.`,
    };
  }
  if (floatBalance != null && amountMinor > floatBalance) {
    return {
      severity: "warn",
      message:
        "Insufficient float — please contact Lyfe operations to top up.",
    };
  }
  return null;
}

function formatUsdIndicative(
  amountMinor: number,
  rates: { USD?: number } | undefined,
): string {
  if (!rates?.USD) return "Loading rates…";
  const usd = ((amountMinor / 100) * rates.USD).toFixed(2);
  return `≈ USD ${usd}`;
}

