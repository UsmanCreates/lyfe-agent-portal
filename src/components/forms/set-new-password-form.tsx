"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "@/lib/toast";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { confirmPasswordReset } from "@/lib/api/auth";
import { cn } from "@/lib/utils";
import { ApiError } from "@/types";

// Single source of truth for what a valid new password looks like. The Zod
// schema below mirrors the same rules — if you add a requirement, add it in
// both places. The checklist visualises this in real time as the user types.
const PASSWORD_REQUIREMENTS: ReadonlyArray<{
  label: string;
  test: (value: string) => boolean;
}> = [
  { label: "At least 8 characters", test: (v) => v.length >= 8 },
  { label: "At least one letter", test: (v) => /[a-zA-Z]/.test(v) },
  { label: "At least one number", test: (v) => /\d/.test(v) },
];

const schema = z
  .object({
    newPassword: z
      .string()
      .min(8, "At least 8 characters")
      .regex(/[a-zA-Z]/, "Must contain at least one letter")
      .regex(/\d/, "Must contain at least one number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match",
  });

type Values = z.infer<typeof schema>;

interface Props {
  emailOrPhone: string;
  code: string;
  onSuccess: () => void;
  submitLabel?: string;
}

export function SetNewPasswordForm({
  emailOrPhone,
  code,
  onSuccess,
  submitLabel = "Set new password",
}: Props) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: "", confirmPassword: "" },
    mode: "onChange",
  });
  const isSubmitting = form.formState.isSubmitting;

  // Watching the field lets us re-render the checklist on every keystroke.
  // We intentionally watch instead of relying on form state — we want live
  // green-checks before the user even blurs the field.
  const password = form.watch("newPassword");

  async function onSubmit(values: Values) {
    try {
      await confirmPasswordReset({
        emailOrPhone,
        code,
        newPassword: values.newPassword,
      });
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn't reset your password. Try again.",
      );
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>New password</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <PasswordChecklist value={password} />

        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirm password</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : submitLabel}
        </Button>
      </form>
    </Form>
  );
}

function PasswordChecklist({ value }: { value: string }) {
  return (
    <ul className="space-y-1 text-xs" aria-label="Password requirements">
      {PASSWORD_REQUIREMENTS.map((req) => {
        const met = req.test(value);
        return (
          <li
            key={req.label}
            className={cn(
              "flex items-center gap-2 transition-colors",
              met
                ? "text-green-600 dark:text-green-400"
                : "text-muted-foreground",
            )}
          >
            {met ? (
              <Check className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Circle className="h-3.5 w-3.5" aria-hidden />
            )}
            <span>{req.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
