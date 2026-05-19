"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { blockAgent } from "@/lib/api/agents";
import { ApiError, type Agent } from "@/types";

interface Props {
  agent: Agent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBlocked: () => void;
}

// Type-to-confirm dialog. Operator must retype the agent's full name,
// case-exact, before the Block button enables. Reason is also required —
// it's persisted in the audit log so we can answer "why was this account
// blocked" later.
export function BlockAgentDialog({
  agent,
  open,
  onOpenChange,
  onBlocked,
}: Props) {
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);

  const nameMatches = typed.trim() === agent.fullName.trim();
  const canSubmit = nameMatches && reason.trim().length > 0 && !pending;

  async function handleConfirm() {
    if (!canSubmit) return;
    setPending(true);
    try {
      await blockAgent(agent.id, reason.trim());
      toast.success(`${agent.fullName} blocked.`);
      onBlocked();
      // Reset for next time the dialog opens.
      setTyped("");
      setReason("");
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Couldn't block the agent.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setTyped("");
          setReason("");
        }
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Block this agent?</AlertDialogTitle>
          <AlertDialogDescription>
            They&apos;ll be signed out, can&apos;t sign in again, and any
            transactions in flight will fail. To confirm, type the agent&apos;s
            full name exactly as shown.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-3 text-sm">
          <p>
            Agent name:{" "}
            <strong className="font-mono">{agent.fullName}</strong>
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="block-confirm">Type to confirm</Label>
            <Input
              id="block-confirm"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              placeholder={agent.fullName}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="block-reason">Reason</Label>
            <Textarea
              id="block-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Briefly explain why this agent is being blocked."
            />
          </div>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              // AlertDialogAction closes by default — keep it open while
              // the request is in flight by preventing the close, then we
              // close ourselves on success.
              e.preventDefault();
              void handleConfirm();
            }}
            disabled={!canSubmit}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {pending ? "Blocking…" : "Block agent"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
