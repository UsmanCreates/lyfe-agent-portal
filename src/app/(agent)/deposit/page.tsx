"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";

import { AmountStep } from "@/components/agent/deposit/amount-step";
import { ConfirmStep } from "@/components/agent/deposit/confirm-step";
import { ErrorScreen } from "@/components/agent/deposit/error-screen";
import { FindCustomerStep } from "@/components/agent/deposit/find-customer-step";
import { SubmittingScreen } from "@/components/agent/deposit/submitting-screen";
import { SuccessStep } from "@/components/agent/deposit/success-step";
import { createDeposit } from "@/lib/api/transactions";
import { cn } from "@/lib/utils";
import { ApiError, type CustomerLookup, type Transaction } from "@/types";

// The deposit wizard is a state machine. Each step has exactly the data it
// needs to advance; the discriminated union prevents us from rendering a
// step with stale or partial state.
type State =
  | { kind: "find" }
  | { kind: "amount"; customer: CustomerLookup }
  | {
      kind: "confirm";
      customer: CustomerLookup;
      amountMinor: number;
    }
  | {
      kind: "submitting";
      customer: CustomerLookup;
      amountMinor: number;
    }
  | {
      kind: "success";
      transaction: Transaction;
      customer: CustomerLookup;
    }
  | {
      kind: "error";
      customer: CustomerLookup;
      amountMinor: number;
      message: string;
      code?: string;
    };

const STEP_LABELS = ["Find", "Amount", "Confirm", "Done"] as const;

export default function DepositPage() {
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>({ kind: "find" });

  async function submit(customer: CustomerLookup, amountMinor: number) {
    setState({ kind: "submitting", customer, amountMinor });
    try {
      const tx = await createDeposit({
        customerPhone: customer.phone,
        amountMinor,
      });
      // Invalidate so the dashboard's float balance and recent-tx list
      // reflect the deposit on next view.
      queryClient.invalidateQueries({ queryKey: ["agents", "me"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      setState({ kind: "success", transaction: tx, customer });
    } catch (err) {
      setState({
        kind: "error",
        customer,
        amountMinor,
        message:
          err instanceof ApiError
            ? err.message
            : "Couldn't submit the deposit.",
        code: err instanceof ApiError ? err.code : undefined,
      });
    }
  }

  // Full-viewport submitting screen sits outside the layout intentionally —
  // it covers the agent shell so the user can't navigate mid-submit.
  if (state.kind === "submitting") {
    return <SubmittingScreen />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 sm:p-6">
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">New Deposit</h1>
        <StepIndicator current={stepNumber(state)} />
      </header>

      {state.kind === "find" && (
        <FindCustomerStep
          onCustomerConfirmed={(customer) =>
            setState({ kind: "amount", customer })
          }
        />
      )}

      {state.kind === "amount" && (
        <AmountStep
          customer={state.customer}
          onBack={() => setState({ kind: "find" })}
          onContinue={(amountMinor) =>
            setState({
              kind: "confirm",
              customer: state.customer,
              amountMinor,
            })
          }
        />
      )}

      {state.kind === "confirm" && (
        <ConfirmStep
          customer={state.customer}
          amountMinor={state.amountMinor}
          onBack={() =>
            setState({ kind: "amount", customer: state.customer })
          }
          onConfirm={() => void submit(state.customer, state.amountMinor)}
        />
      )}

      {state.kind === "success" && (
        <SuccessStep
          transaction={state.transaction}
          customer={state.customer}
          onNewDeposit={() => setState({ kind: "find" })}
        />
      )}

      {state.kind === "error" && (
        <ErrorScreen
          customer={state.customer}
          amountMinor={state.amountMinor}
          message={state.message}
          code={state.code}
          supportRef={makeSupportRef(state.customer.phone)}
          onRetry={() => void submit(state.customer, state.amountMinor)}
          onCancel={() => setState({ kind: "find" })}
        />
      )}
    </div>
  );
}

function stepNumber(state: State): number {
  switch (state.kind) {
    case "find":
      return 1;
    case "amount":
      return 2;
    case "confirm":
    case "submitting":
      return 3;
    case "success":
    case "error":
      return 4;
  }
}

function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2 text-xs" aria-label="Progress">
      {STEP_LABELS.map((label, i) => {
        const idx = i + 1;
        const done = idx < current;
        const active = idx === current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary text-primary",
                !done && !active && "border-muted text-muted-foreground",
              )}
              aria-current={active ? "step" : undefined}
            >
              {done ? <Check className="h-3 w-3" /> : idx}
            </span>
            <span
              className={cn(
                active ? "font-medium" : "text-muted-foreground",
                "hidden sm:inline",
              )}
            >
              {label}
            </span>
            {i < STEP_LABELS.length - 1 && (
              <span className="ml-1 hidden h-px flex-1 bg-border sm:block" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// Synthetic operator reference for support tickets. Used in the error screen
// when no real transaction id exists. Format keeps it greppable and
// trivially decodable: LYF-ERR-<yyyymmddhhmm>-<last4 of phone>.
function makeSupportRef(phone: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp =
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `${pad(now.getHours())}${pad(now.getMinutes())}`;
  const last4 = phone.replace(/\D/g, "").slice(-4) || "0000";
  return `LYF-ERR-${stamp}-${last4}`;
}
