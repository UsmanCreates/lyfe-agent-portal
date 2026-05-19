"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

// Route-segment error boundary for the agent app. Renders inside the
// AgentShell — top bar + sidebar still visible — so the user keeps their
// navigation context even when a page crashed.

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AgentError({ error, reset }: Props) {
  const reference = useMemo(() => {
    if (error.digest) return error.digest;
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const tail = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `LYF-ERR-${stamp}-${tail}`;
  }, [error.digest]);

  return (
    <div className="mx-auto max-w-xl p-4 sm:p-6">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 pt-10 pb-8 text-center">
          <div className="rounded-full bg-destructive/10 p-3 text-destructive">
            <AlertTriangle className="h-6 w-6" aria-hidden />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold">Something went wrong</h1>
            <p className="max-w-sm text-sm text-muted-foreground">
              We&apos;ve logged the issue. Try again — if it persists, share
              the reference below with support.
            </p>
          </div>
          <code className="rounded-md bg-muted px-3 py-1.5 text-xs text-muted-foreground">
            {reference}
          </code>
          <Button onClick={() => reset()} className="mt-2">
            <RotateCw className="mr-2 h-4 w-4" />
            Try again
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
