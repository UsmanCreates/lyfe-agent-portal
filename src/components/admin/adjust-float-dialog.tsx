"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "@/lib/toast";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { adjustAgentFloat } from "@/lib/api/agents";
import { formatGmd } from "@/lib/currency/format";
import { parseGmdInput } from "@/lib/utils";
import { ApiError, type Agent } from "@/types";

const schema = z.object({
  direction: z.enum(["credit", "debit"]),
  // Major-units GMD as a string. We parse to minor units at submit time.
  amount: z
    .string()
    .min(1, "Enter an amount")
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid GMD amount"),
  reason: z.string().trim().min(3, "Explain why you're making this adjustment"),
});
type Values = z.infer<typeof schema>;

interface Props {
  agent: Agent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdjusted: () => void;
}

export function AdjustFloatDialog({
  agent,
  open,
  onOpenChange,
  onAdjusted,
}: Props) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { direction: "credit", amount: "", reason: "" },
  });

  async function onSubmit(values: Values) {
    const minor = parseGmdInput(values.amount);
    if (minor == null || minor <= 0) {
      form.setError("amount", { message: "Enter a positive GMD amount." });
      return;
    }
    // Direction maps to the sign of the delta the backend expects.
    const delta = values.direction === "credit" ? minor : -minor;

    // Client-side floor check so the admin sees the error before the
    // round-trip. The backend also enforces this.
    if (delta < 0 && agent.floatBalance + delta < 0) {
      form.setError("amount", {
        message: `Cannot debit more than the current float (${formatGmd(agent.floatBalance)}).`,
      });
      return;
    }

    try {
      await adjustAgentFloat({
        agentId: agent.id,
        delta,
        reason: values.reason.trim(),
      });
      toast.success(
        values.direction === "credit"
          ? `Credited ${formatGmd(minor)} to ${agent.fullName}.`
          : `Debited ${formatGmd(minor)} from ${agent.fullName}.`,
      );
      onAdjusted();
      form.reset();
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn't adjust float. Try again.",
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust float balance</DialogTitle>
          <DialogDescription>
            Current balance:{" "}
            <strong>{formatGmd(agent.floatBalance)}</strong>. Every
            adjustment is recorded in the audit log.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="direction"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>Type</FormLabel>
                  <FormControl>
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      className="flex gap-6"
                    >
                      <label className="flex items-center gap-2 text-sm">
                        <RadioGroupItem value="credit" id="dir-credit" />
                        Credit (+)
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <RadioGroupItem value="debit" id="dir-debit" />
                        Debit (−)
                      </label>
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount (GMD)</FormLabel>
                  <FormControl>
                    <div className="flex">
                      <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
                        GMD
                      </span>
                      <Input
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        className="rounded-l-none"
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="e.g. End-of-day reconciliation following cash collection."
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Required. Appears in the agent&apos;s audit history.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={form.formState.isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? "Saving…" : "Apply adjustment"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
