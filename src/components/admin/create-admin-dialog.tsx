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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  createAdmin,
  type CreatedAdminResponse,
} from "@/lib/api/admin";
import { COUNTRY } from "@/lib/countries";
import { ApiError } from "@/types";

const schema = z.object({
  name: z.string().min(2, "Enter the admin's full name"),
  email: z.string().email("Enter a valid email"),
  digits: z
    .string()
    .regex(
      new RegExp(`^\\d{${COUNTRY.phoneLocalDigits}}$`),
      `Enter ${COUNTRY.phoneLocalDigits} digits`,
    ),
});
type Values = z.infer<typeof schema>;

type DialogState =
  | { kind: "form" }
  | { kind: "success"; response: CreatedAdminResponse };

interface Props {
  onCreated: () => void;
}

export function CreateAdminDialog({ onCreated }: Props) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<DialogState>({ kind: "form" });
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", digits: "" },
  });

  async function onSubmit(values: Values) {
    try {
      const response = await createAdmin({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.digits,
        countryCode: COUNTRY.phoneCountryCode,
      });
      setState({ kind: "success", response });
      onCreated();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Couldn't create the admin.",
      );
    }
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      form.reset();
      setState({ kind: "form" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="mr-2 h-4 w-4" />
          Create admin
        </Button>
      </DialogTrigger>
      <DialogContent>
        {state.kind === "form" && (
          <>
            <DialogHeader>
              <DialogTitle>Create a new admin</DialogTitle>
              <DialogDescription>
                Their record goes in the directory now; the invite link below
                lets them set a password.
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
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full name</FormLabel>
                      <FormControl>
                        <Input
                          autoComplete="name"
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
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          autoComplete="email"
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
                  name="digits"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone number</FormLabel>
                      <FormControl>
                        <div className="flex">
                          <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
                            {COUNTRY.phoneCountryCode}
                          </span>
                          <Input
                            type="tel"
                            inputMode="numeric"
                            maxLength={COUNTRY.phoneLocalDigits}
                            autoComplete="tel-national"
                            className="rounded-l-none"
                            disabled={form.formState.isSubmitting}
                            {...field}
                          />
                        </div>
                      </FormControl>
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
                  <Button type="submit" disabled={form.formState.isSubmitting}>
                    {form.formState.isSubmitting
                      ? "Creating…"
                      : "Create admin"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </>
        )}

        {state.kind === "success" && (
          <SuccessView
            response={state.response}
            onDone={() => handleOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SuccessView({
  response,
  onDone,
}: {
  response: CreatedAdminResponse;
  onDone: () => void;
}) {
  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/accept-invite/${response.invite.token}`
      : `/accept-invite/${response.invite.token}`;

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
        <DialogTitle>Admin created</DialogTitle>
        <DialogDescription>
          Share the invite link with <strong>{response.admin.name}</strong> so
          they can set their password.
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
