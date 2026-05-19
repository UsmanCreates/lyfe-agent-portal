"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, ExternalLink, UserPlus } from "lucide-react";
import { useState } from "react";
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
  DialogTrigger,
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
import { createAgentInvite } from "@/lib/api/admin";
import { ApiError, type Invite } from "@/types";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  agencyName: z.string().optional(),
});
type Values = z.infer<typeof schema>;

// State inside the dialog: form → success (showing the generated URL) →
// reset on close. Pulled to a discriminated union so each phase only
// renders what it should.
type DialogState =
  | { kind: "form" }
  | { kind: "success"; invite: Invite };

export function InviteAgentDialog() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<DialogState>({ kind: "form" });

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", agencyName: "" },
  });

  async function onSubmit(values: Values) {
    try {
      const invite = await createAgentInvite({
        email: values.email,
        agencyName: values.agencyName || undefined,
      });
      setState({ kind: "success", invite });
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn't issue the invite. Try again.",
      );
    }
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      // Closing — reset for the next time the dialog opens.
      form.reset();
      setState({ kind: "form" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="mr-2 h-4 w-4" />
          Invite agent
        </Button>
      </DialogTrigger>
      <DialogContent>
        {state.kind === "form" && (
          <>
            <DialogHeader>
              <DialogTitle>Invite a new agent</DialogTitle>
              <DialogDescription>
                We&apos;ll generate a one-time link. The agent completes
                onboarding and KYC themselves.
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
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          autoComplete="email"
                          placeholder="newhire@example.gm"
                          disabled={form.formState.isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="agencyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Initial agency name (optional)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Acme Mobile Money"
                          disabled={form.formState.isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        The agent can change this when they accept the invite.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleOpenChange(false)}
                    disabled={form.formState.isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={form.formState.isSubmitting}
                  >
                    {form.formState.isSubmitting ? "Sending…" : "Send invite"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </>
        )}

        {state.kind === "success" && (
          <SuccessView
            invite={state.invite}
            onDone={() => handleOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SuccessView({
  invite,
  onDone,
}: {
  invite: Invite;
  onDone: () => void;
}) {
  // Production would email this — for v1 we show it inline so the admin
  // can copy and forward manually.
  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/accept-invite/${invite.token}`
      : `/accept-invite/${invite.token}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success("Invite link copied.");
    } catch {
      toast.error("Couldn't copy. Select the link and copy it manually.");
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Invite ready</DialogTitle>
        <DialogDescription>
          Share this link with <strong>{invite.email}</strong>. It expires
          in 24 hours.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">Invite URL</p>
        <div className="flex items-center gap-2 rounded-md border bg-muted p-2 text-xs">
          <code className="flex-1 truncate" title={inviteUrl}>
            {inviteUrl}
          </code>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleCopy}
            aria-label="Copy invite URL"
          >
            <Copy className="h-4 w-4" />
          </Button>
          <Button
            asChild
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open invite URL"
          >
            <a href={inviteUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </div>
      <DialogFooter>
        <Button type="button" onClick={onDone}>
          Done
        </Button>
      </DialogFooter>
    </>
  );
}
