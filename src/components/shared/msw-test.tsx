"use client";

import { useEffect, useState } from "react";

import { getMyAgent } from "@/lib/api/agents";
import { signInWithPassword } from "@/lib/api/auth";
import { useAuthStore } from "@/stores/auth.store";
import { ApiError, type Agent } from "@/types";

// End-to-end smoke test that exercises the whole stack:
//   service layer → axios client (with auth interceptor) → MSW → mock db
// Lives only on the home page. Not a real feature.
const MOCK_AGENT_EMAIL = "agent@lyfe.gm";
const MOCK_AGENT_PASSWORD = "Agent@123";

type Result =
  | { state: "loading"; step: "signing-in" | "fetching-agent" }
  | { state: "ok"; agent: Agent }
  | { state: "error"; status?: number; code?: string; message: string };

export function MswTest() {
  const [result, setResult] = useState<Result>({
    state: "loading",
    step: "signing-in",
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await signInWithPassword({
          email: MOCK_AGENT_EMAIL,
          password: MOCK_AGENT_PASSWORD,
        });
        if (cancelled) return;
        useAuthStore.getState().setSession(session);
        setResult({ state: "loading", step: "fetching-agent" });
        const agent = await getMyAgent();
        if (cancelled) return;
        setResult({ state: "ok", agent });
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setResult({
            state: "error",
            status: err.status,
            code: err.code,
            message: err.message,
          });
        } else {
          setResult({
            state: "error",
            message: err instanceof Error ? err.message : "Unknown error",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="mt-8 w-full max-w-2xl rounded-lg border bg-card p-4 text-card-foreground">
      <header className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold">MSW smoke test</h2>
        <code className="text-xs text-muted-foreground">
          signInWithPassword → getMyAgent
        </code>
      </header>
      {result.state === "loading" && (
        <p className="text-sm text-muted-foreground">
          {result.step === "signing-in" ? "Signing in…" : "Fetching agent…"}
        </p>
      )}
      {result.state === "ok" && (
        <>
          <p className="mb-2 text-sm text-green-600 dark:text-green-400">
            ok — signed in as {result.agent.fullName}
          </p>
          <pre className="max-h-64 overflow-auto rounded bg-muted p-3 text-xs">
            {JSON.stringify(result.agent, null, 2)}
          </pre>
        </>
      )}
      {result.state === "error" && (
        <>
          <p className="mb-2 text-sm text-red-600 dark:text-red-400">
            error
            {result.status ? ` — ${result.status}` : ""}
            {result.code ? ` (${result.code})` : ""}: {result.message}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Mock handlers fail ~1 in 20 calls; refresh and it should usually
            succeed.
          </p>
        </>
      )}
    </section>
  );
}
