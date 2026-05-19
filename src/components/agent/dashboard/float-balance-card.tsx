"use client";

import { Info } from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useForexRates } from "@/hooks/useForexRates";
import { useMyAgent } from "@/hooks/useMyAgent";
import { formatGmd, formatIndicative } from "@/lib/currency/format";

// Long-form explainer attached to the (i) icon. Spelled out in full because
// agents often forget which point in the replenishment loop their cash is at.
const TOOLTIP_TEXT =
  "Your prefunded balance available for customer deposits. Replenishment happens when Lyfe operations collects cash from your location, deposits it to our partner bank, and verifies — your balance updates after verification.";

export function FloatBalanceCard() {
  const agentQuery = useMyAgent();
  const forexQuery = useForexRates();

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <span>Float Balance</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="What is float balance?"
                className="text-muted-foreground/70 transition-colors hover:text-foreground"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs text-xs leading-snug">
              {TOOLTIP_TEXT}
            </TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {agentQuery.isPending ? (
          <>
            <Skeleton className="mb-2 h-8 w-36" />
            <Skeleton className="h-3 w-48" />
          </>
        ) : agentQuery.isError || !agentQuery.data ? (
          <p className="text-sm text-muted-foreground">
            Unable to load balance.
          </p>
        ) : (
          <>
            <p className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {formatGmd(agentQuery.data.floatBalance)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {forexQuery.data
                ? formatIndicative(
                    agentQuery.data.floatBalance,
                    forexQuery.data.rates,
                  )
                : forexQuery.isPending
                  ? "Loading rates…"
                  : "Rates unavailable"}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
