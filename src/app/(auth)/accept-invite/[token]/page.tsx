"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "@/lib/toast";
import { z } from "zod";

import { Button } from "@/components/ui/button";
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
import { Label } from "@/components/ui/label";
import { InlineLoader } from "@/components/shared/loading-screen";
import { acceptInvite, lookupInvite } from "@/lib/api/auth";
import { useAuthStore } from "@/stores/auth.store";
import { ApiError, type Invite } from "@/types";

import { COUNTRY } from "@/lib/countries";

const COUNTRY_CODE = COUNTRY.phoneCountryCode;
const NATIONAL_DIGITS = COUNTRY.phoneLocalDigits;

const schema = z
  .object({
    fullName: z.string().min(2, "Enter your full name"),
    agencyName: z.string().min(2, "Enter the agency name"),
    digits: z
      .string()
      .regex(
        new RegExp(`^\\d{${NATIONAL_DIGITS}}$`),
        `Enter ${NATIONAL_DIGITS} digits`,
      ),
    password: z
      .string()
      .min(8, "At least 8 characters")
      .regex(/[a-zA-Z]/, "Must contain at least one letter")
      .regex(/\d/, "Must contain at least one number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match",
  });

type Values = z.infer<typeof schema>;

type State =
  | { kind: "loading" }
  | { kind: "valid"; invite: Invite }
  | { kind: "invalid"; message: string };

interface Props {
  params: { token: string };
}

export default function AcceptInvitePage({ params }: Props) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });

  // Validate the token up front so we can show "this link is bad" before the
  // user fills anything out.
  useEffect(() => {
    let cancelled = false;
    lookupInvite(params.token)
      .then((invite) => {
        if (cancelled) return;
        setState({ kind: "valid", invite });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof ApiError
            ? err.message
            : "Couldn't load the invite. Try again later.";
        setState({ kind: "invalid", message });
      });
    return () => {
      cancelled = true;
    };
  }, [params.token]);

  if (state.kind === "loading") {
    // Centered within the auth card content area — using full-viewport
    // LoadingScreen here would punch a hole through the card layout.
    return (
      <div className="flex justify-center py-6">
        <InlineLoader message="Checking invite…" />
      </div>
    );
  }
  if (state.kind === "invalid") {
    return <InvalidInviteView message={state.message} />;
  }

  return (
    <ValidInviteForm
      invite={state.invite}
      token={params.token}
      onAccepted={() => router.push("/kyc")}
    />
  );
}

function ValidInviteForm({
  invite,
  token,
  onAccepted,
}: {
  invite: Invite;
  token: string;
  onAccepted: () => void;
}) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: "",
      agencyName: "",
      digits: "",
      password: "",
      confirmPassword: "",
    },
  });
  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: Values) {
    try {
      const session = await acceptInvite({
        token,
        fullName: values.fullName,
        agencyName: values.agencyName,
        phone: values.digits,
        countryCode: COUNTRY_CODE,
        password: values.password,
      });
      useAuthStore.getState().setSession(session);
      toast.success("Account created. Let's complete your KYC.");
      onAccepted();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn't create your account. Try again.",
      );
    }
  }

  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Accept your invite
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You&apos;ve been invited as an agent. Finish creating your account below.
        </p>
      </header>

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
        >
          {/* Read-only — the email comes from the invite and can't be changed
               here. If it's wrong, the admin needs to issue a new invite.
               This is a plain Label + Input (not a Form field) because there
               is no react-hook-form state to bind. */}
          <div className="space-y-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              value={invite.email}
              readOnly
              disabled
            />
            <p className="text-[0.8rem] text-muted-foreground">
              Set by your administrator on the invite.
            </p>
          </div>

          <FormField
            control={form.control}
            name="fullName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full name</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="name"
                    placeholder="Fatou Ceesay"
                    disabled={isSubmitting}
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
                <FormLabel>Agency name</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="organization"
                    placeholder="Ceesay Mobile Money"
                    disabled={isSubmitting}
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
                      {COUNTRY_CODE}
                    </span>
                    <Input
                      type="tel"
                      inputMode="numeric"
                      maxLength={NATIONAL_DIGITS}
                      autoComplete="tel-national"
                      placeholder="7000099"
                      disabled={isSubmitting}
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
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    disabled={isSubmitting}
                    {...field}
                  />
                </FormControl>
                <FormDescription className="text-xs">
                  At least 8 characters, with a letter and a number.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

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
            {isSubmitting ? "Creating account…" : "Create account"}
          </Button>
        </form>
      </Form>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}

function InvalidInviteView({ message }: { message: string }) {
  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          Invite unavailable
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </header>
      <p className="text-center text-sm">
        <Link href="/sign-in" className="font-medium hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
