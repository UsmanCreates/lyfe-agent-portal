"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { toast } from "@/lib/toast";

import { SetNewPasswordForm } from "@/components/forms/set-new-password-form";
import { InlineLoader } from "@/components/shared/loading-screen";
import { parseResetToken } from "@/lib/auth/reset-token";

// useSearchParams puts this subtree into client-side rendering. Wrapping in a
// Suspense boundary keeps Next.js's static-render path happy and lets the
// fallback show until the query string is readable on the client.
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<InlineLoader message="Loading reset link…" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenRaw = searchParams.get("token");
  const decoded = tokenRaw ? parseResetToken(tokenRaw) : null;

  if (!decoded) {
    return <InvalidLinkView />;
  }

  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Set a new password
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Resetting for <strong>{decoded.emailOrPhone}</strong>.
        </p>
      </header>
      <SetNewPasswordForm
        emailOrPhone={decoded.emailOrPhone}
        code={decoded.code}
        onSuccess={() => {
          toast.success("Password updated. Sign in with your new password.");
          router.push("/sign-in");
        }}
      />
      <p className="mt-6 text-center text-xs text-muted-foreground">
        <Link href="/sign-in" className="hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}

function InvalidLinkView() {
  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          Invalid reset link
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This link is missing a token or its token is malformed. Request a
          new one to continue.
        </p>
      </header>
      <p className="text-center text-sm">
        <Link
          href="/forgot-password"
          className="font-medium hover:underline"
        >
          Request a new reset link
        </Link>
      </p>
    </>
  );
}
