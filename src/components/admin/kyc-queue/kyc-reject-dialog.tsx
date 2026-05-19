"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { rejectKyc } from "@/lib/api/kyc";
import { ApiError } from "@/types";

// Canned rejection reasons that compliance has approved. The "other"
// option opens a free-text field; the reason is always at least 10 chars.
const PRESET_REASONS: ReadonlyArray<string> = [
  "ID document is blurry or unreadable.",
  "Selfie doesn't match the ID photo.",
  "Document appears to be expired.",
  "Personal details don't match the submitted documents.",
  "Supporting document is invalid or unreadable.",
];

const OTHER_VALUE = "__other__";
const MIN_REASON_LENGTH = 10;

interface Props {
  submissionId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRejected: () => void;
}

export function KycRejectDialog({
  submissionId,
  open,
  onOpenChange,
  onRejected,
}: Props) {
  const [selected, setSelected] = useState<string>(PRESET_REASONS[0]!);
  const [otherText, setOtherText] = useState("");
  const [pending, setPending] = useState(false);

  const isOther = selected === OTHER_VALUE;
  const reason = isOther ? otherText.trim() : selected;
  const canSubmit =
    submissionId !== null &&
    !pending &&
    reason.length >= MIN_REASON_LENGTH;

  async function handleSubmit() {
    if (!submissionId || !canSubmit) return;
    setPending(true);
    try {
      await rejectKyc(submissionId, reason);
      // The mocked notification is just a toast — production wires this
      // to an SMS/email job.
      toast.success("KYC rejected. Notification sent to the agent.");
      onRejected();
      // Reset state for the next time the dialog opens.
      setSelected(PRESET_REASONS[0]!);
      setOtherText("");
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Couldn't reject the submission.",
      );
    } finally {
      setPending(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      setSelected(PRESET_REASONS[0]!);
      setOtherText("");
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject submission</DialogTitle>
          <DialogDescription>
            Pick a reason so the agent knows what to fix. They&apos;ll be
            notified automatically.
          </DialogDescription>
        </DialogHeader>

        <RadioGroup
          value={selected}
          onValueChange={setSelected}
          className="space-y-2"
        >
          {PRESET_REASONS.map((reason) => (
            <label
              key={reason}
              className="flex items-start gap-2 rounded-md border p-3 text-sm hover:bg-accent"
            >
              <RadioGroupItem value={reason} className="mt-0.5" />
              <span>{reason}</span>
            </label>
          ))}
          <label className="flex items-start gap-2 rounded-md border p-3 text-sm hover:bg-accent">
            <RadioGroupItem value={OTHER_VALUE} className="mt-0.5" />
            <span>Other (specify)</span>
          </label>
        </RadioGroup>

        {isOther && (
          <div className="space-y-1">
            <Label htmlFor="other-reason" className="text-xs">
              Reason
            </Label>
            <Textarea
              id="other-reason"
              value={otherText}
              onChange={(e) => setOtherText(e.target.value)}
              rows={3}
              placeholder="Explain what's wrong with the submission (min 10 characters)."
            />
            {otherText.length > 0 && otherText.length < MIN_REASON_LENGTH ? (
              <p className="text-xs text-destructive">
                At least {MIN_REASON_LENGTH} characters.
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleSubmit}
            disabled={!canSubmit}
          >
            {pending ? "Rejecting…" : "Reject submission"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
