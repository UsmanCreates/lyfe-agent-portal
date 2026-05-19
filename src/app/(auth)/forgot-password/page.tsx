"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "@/lib/toast";
import { z } from "zod";

import { SetNewPasswordForm } from "@/components/forms/set-new-password-form";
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
import { buildResetToken } from "@/lib/auth/reset-token";
import { requestPasswordReset } from "@/lib/api/auth";
import { ApiError } from "@/types";

import { COUNTRY } from "@/lib/countries";

const COUNTRY_CODE = COUNTRY.phoneCountryCode;
const NATIONAL_DIGITS = COUNTRY.phoneLocalDigits;
const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

// ---------- Schemas ----------

const emailRequestSchema = z.object({
  email: z.string().email("Enter a valid email"),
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

type EmailRequestValues = z.infer<typeof emailRequestSchema>;
type PhoneRequestValues = z.infer<typeof phoneRequestSchema>;
type OtpValues = z.infer<typeof otpSchema>;

// ---------- Step machine ----------
//
// Three states the page can be in. We keep the OTP code from the request
// response on the verify step so we can construct the v1 mock deep-link; the
// real backend won't return the code there.

type Step =
  | { kind: "request" }
  | { kind: "verify"; emailOrPhone: string; debugCode?: string }
  | { kind: "reset"; emailOrPhone: string; code: string };

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "request" });

  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Reset your password
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {step.kind === "request" &&
            "Enter your email or phone and we'll send a verification code."}
          {step.kind === "verify" &&
            "Enter the 6-digit code we sent to confirm it's you."}
          {step.kind === "reset" && "Choose a new password for your account."}
        </p>
      </header>

      {step.kind === "request" && (
        <RequestStep
          onSent={(emailOrPhone, debugCode) =>
            setStep({ kind: "verify", emailOrPhone, debugCode })
          }
        />
      )}

      {step.kind === "verify" && (
        <VerifyStep
          emailOrPhone={step.emailOrPhone}
          debugCode={step.debugCode}
          onVerified={(code) =>
            setStep({ kind: "reset", emailOrPhone: step.emailOrPhone, code })
          }
          onChangeContact={() => setStep({ kind: "request" })}
        />
      )}

      {step.kind === "reset" && (
        <SetNewPasswordForm
          emailOrPhone={step.emailOrPhone}
          code={step.code}
          onSuccess={() => {
            toast.success(
              "Password updated. Sign in with your new password.",
            );
            router.push("/sign-in");
          }}
        />
      )}

      <p className="mt-6 text-center text-xs text-muted-foreground">
        <Link href="/sign-in" className="hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}

// ---------- Step 1: Request ----------

function RequestStep({
  onSent,
}: {
  onSent: (emailOrPhone: string, debugCode?: string) => void;
}) {
  return (
    <Tabs defaultValue="email" className="w-full">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="email">Email</TabsTrigger>
        <TabsTrigger value="phone">Phone</TabsTrigger>
      </TabsList>
      <TabsContent value="email" className="pt-6">
        <EmailRequestForm onSent={onSent} />
      </TabsContent>
      <TabsContent value="phone" className="pt-6">
        <PhoneRequestForm onSent={onSent} />
      </TabsContent>
    </Tabs>
  );
}

async function sendResetRequest(
  emailOrPhone: string,
  onSent: (eop: string, code?: string) => void,
): Promise<void> {
  try {
    const res = await requestPasswordReset({ emailOrPhone });
    if (res.__debug_code) {
      console.info(`[mock] reset code for ${emailOrPhone}: ${res.__debug_code}`);
    }
    onSent(emailOrPhone, res.__debug_code);
  } catch (err) {
    toast.error(
      err instanceof ApiError ? err.message : "Couldn't send code. Try again.",
    );
  }
}

function EmailRequestForm({
  onSent,
}: {
  onSent: (emailOrPhone: string, debugCode?: string) => void;
}) {
  const form = useForm<EmailRequestValues>({
    resolver: zodResolver(emailRequestSchema),
    defaultValues: { email: "" },
  });
  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: EmailRequestValues) {
    await sendResetRequest(values.email, onSent);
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
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Send OTP"}
        </Button>
      </form>
    </Form>
  );
}

function PhoneRequestForm({
  onSent,
}: {
  onSent: (emailOrPhone: string, debugCode?: string) => void;
}) {
  const form = useForm<PhoneRequestValues>({
    resolver: zodResolver(phoneRequestSchema),
    defaultValues: { digits: "" },
  });
  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: PhoneRequestValues) {
    await sendResetRequest(`${COUNTRY_CODE}${values.digits}`, onSent);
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

// ---------- Step 2: Verify ----------
//
// We don't have a separate verify endpoint — the mock /auth/reset-password
// validates the OTP at the same time it sets the password. So this step just
// collects the code into the page state and advances. If the code turns out
// to be wrong, the user finds out at submit time.

function VerifyStep({
  emailOrPhone,
  debugCode,
  onVerified,
  onChangeContact,
}: {
  emailOrPhone: string;
  debugCode?: string;
  onVerified: (code: string) => void;
  onChangeContact: () => void;
}) {
  const form = useForm<OtpValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: { code: "" },
  });
  const isSubmitting = form.formState.isSubmitting;
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [resending, setResending] = useState(false);
  const [latestDebugCode, setLatestDebugCode] = useState(debugCode);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft]);

  // v1 mock-only convenience: emit the deep-link URL on every code refresh
  // so QA can paste it instead of typing the OTP. In real builds debugCode
  // is undefined and the link is never constructed.
  useEffect(() => {
    if (!latestDebugCode) return;
    const token = buildResetToken(emailOrPhone, latestDebugCode);
    console.info(
      `[mock] reset deep-link: /reset-password?token=${token}`,
    );
  }, [emailOrPhone, latestDebugCode]);

  async function onSubmit(values: OtpValues) {
    onVerified(values.code);
  }

  async function handleResend() {
    setResending(true);
    try {
      const res = await requestPasswordReset({ emailOrPhone });
      if (res.__debug_code) {
        console.info(
          `[mock] reset code for ${emailOrPhone}: ${res.__debug_code}`,
        );
        setLatestDebugCode(res.__debug_code);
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
            Code sent to <strong>{emailOrPhone}</strong>.
          </p>
          <button
            type="button"
            onClick={onChangeContact}
            className="mt-1 text-xs text-muted-foreground hover:underline"
          >
            Wrong address? Change it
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
          {isSubmitting ? "Continuing…" : "Continue"}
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
