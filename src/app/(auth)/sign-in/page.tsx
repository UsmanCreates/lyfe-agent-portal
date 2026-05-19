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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  requestOtp,
  signInWithPassword,
  verifyOtp,
} from "@/lib/api/auth";
import { useAuthStore } from "@/stores/auth.store";
import { ApiError, type Session } from "@/types";

import { COUNTRY } from "@/lib/countries";

const COUNTRY_CODE = COUNTRY.phoneCountryCode;
const NATIONAL_DIGITS = COUNTRY.phoneLocalDigits;
const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

// ---------- Schemas ----------

const emailSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const phoneRequestSchema = z.object({
  digits: z
    .string()
    .regex(
      new RegExp(`^\\d{${NATIONAL_DIGITS}}$`),
      `Enter ${NATIONAL_DIGITS} digits`,
    ),
});

const otpSchema = z.object({
  code: z
    .string()
    .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), "Enter the 6-digit code"),
});

type EmailFormValues = z.infer<typeof emailSchema>;
type PhoneRequestFormValues = z.infer<typeof phoneRequestSchema>;
type OtpFormValues = z.infer<typeof otpSchema>;

// ---------- Page ----------

export default function SignInPage() {
  const router = useRouter();

  // Stash the session in the store (which writes the role-hint cookie middleware
  // needs) and route by role. Done once here so each form doesn't repeat it.
  function handleSignedIn(session: Session) {
    useAuthStore.getState().setSession(session);
    const dest = session.user.role === "super_admin" ? "/overview" : "/dashboard";
    router.push(dest);
  }

  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sign in to manage top-ups for your customers.
        </p>
      </header>

      <Tabs defaultValue="email" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="email">Email</TabsTrigger>
          <TabsTrigger value="phone">Phone</TabsTrigger>
        </TabsList>
        <TabsContent value="email" className="pt-6">
          <EmailForm onSignedIn={handleSignedIn} />
        </TabsContent>
        <TabsContent value="phone" className="pt-6">
          <PhoneTab onSignedIn={handleSignedIn} />
        </TabsContent>
      </Tabs>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Need an account? Contact your administrator for an invite.
      </p>
    </>
  );
}

// ---------- Email tab ----------

function EmailForm({ onSignedIn }: { onSignedIn: (s: Session) => void }) {
  const form = useForm<EmailFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "", password: "" },
  });
  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: EmailFormValues) {
    try {
      const session = await signInWithPassword({
        email: values.email,
        password: values.password,
      });
      onSignedIn(session);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Sign-in failed. Try again.",
      );
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
                  placeholder="you@example.com"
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
          name="password"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <FormLabel>Password</FormLabel>
                <Link
                  href="/forgot-password"
                  className="text-xs text-muted-foreground hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </Form>
  );
}

// ---------- Phone tab ----------

type PhoneStep =
  | { kind: "request" }
  | { kind: "verify"; phone: string };

function PhoneTab({ onSignedIn }: { onSignedIn: (s: Session) => void }) {
  const [step, setStep] = useState<PhoneStep>({ kind: "request" });

  if (step.kind === "request") {
    return (
      <PhoneRequestForm
        onRequested={(phone) => setStep({ kind: "verify", phone })}
      />
    );
  }
  return (
    <PhoneVerifyForm
      phone={step.phone}
      onSignedIn={onSignedIn}
      onChangeNumber={() => setStep({ kind: "request" })}
    />
  );
}

function PhoneRequestForm({
  onRequested,
}: {
  onRequested: (phone: string) => void;
}) {
  const form = useForm<PhoneRequestFormValues>({
    resolver: zodResolver(phoneRequestSchema),
    defaultValues: { digits: "" },
  });
  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: PhoneRequestFormValues) {
    const phone = `${COUNTRY_CODE}${values.digits}`;
    try {
      const res = await requestOtp({ phone });
      if (res.__debug_code) {
        console.info(`[mock] OTP for ${phone}: ${res.__debug_code}`);
      }
      onRequested(phone);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Couldn't send code. Try again.",
      );
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
                    placeholder="7000002"
                    autoComplete="tel-national"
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
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Send OTP"}
        </Button>
      </form>
    </Form>
  );
}

function PhoneVerifyForm({
  phone,
  onSignedIn,
  onChangeNumber,
}: {
  phone: string;
  onSignedIn: (s: Session) => void;
  onChangeNumber: () => void;
}) {
  const form = useForm<OtpFormValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: { code: "" },
  });
  const isSubmitting = form.formState.isSubmitting;
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [resending, setResending] = useState(false);

  // Tick down the resend cooldown. Stops at zero — the resend button gates on
  // `secondsLeft <= 0`.
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft]);

  async function onSubmit(values: OtpFormValues) {
    try {
      const session = await verifyOtp({ phone, code: values.code });
      onSignedIn(session);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn't verify code. Try again.",
      );
      form.reset({ code: "" });
    }
  }

  async function handleResend() {
    setResending(true);
    try {
      const res = await requestOtp({ phone });
      if (res.__debug_code) {
        console.info(`[mock] OTP for ${phone}: ${res.__debug_code}`);
      }
      toast.success("Code re-sent.");
      setSecondsLeft(RESEND_SECONDS);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Couldn't resend code.",
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <p className="text-sm">
            We sent a 6-digit code to <strong>{phone}</strong>.
          </p>
          <button
            type="button"
            onClick={onChangeNumber}
            className="mt-1 text-xs text-muted-foreground hover:underline"
          >
            Wrong number? Change it
          </button>
        </div>
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="sr-only">Verification code</FormLabel>
              <FormControl>
                <InputOTP
                  maxLength={OTP_LENGTH}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={isSubmitting}
                  containerClassName="justify-center"
                >
                  <InputOTPGroup>
                    {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                      <InputOTPSlot key={i} index={i} />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Verifying…" : "Verify and sign in"}
        </Button>
        <div className="text-center text-xs text-muted-foreground">
          {secondsLeft > 0 ? (
            <span>Resend code in {secondsLeft}s</span>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="hover:underline disabled:opacity-50"
            >
              {resending ? "Sending…" : "Resend code"}
            </button>
          )}
        </div>
      </form>
    </Form>
  );
}
