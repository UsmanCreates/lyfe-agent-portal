"use client";

import { useEffect, useState } from "react";

import { LoadingScreen } from "@/components/shared/loading-screen";
import { AUTH_HINT_COOKIE } from "@/stores/auth-cookie";
import { useAuthStore } from "@/stores/auth.store";

// Boot screen design:
//
// The previous version waited on MSW boot before rendering. That coupled the
// spinner's duration to Service Worker lifecycle quirks — and on a browser
// with a stale or hung SW from a previous run, the spinner could stay up
// indefinitely. (Incognito had no such state, so it looked fine.)
//
// New approach: MSW is fire-and-forget. The boot screen only blocks on auth
// rehydration (a sync sessionStorage read wrapped in a microtask — ~5 ms in
// practice) and the one-shot cookie reconciliation. A hard 1.5 s timeout
// guarantees the UI renders no matter what.
//
// Consequences:
// - If an API request fires before MSW is ready (rare; users usually type for
//   a few seconds before hitting submit), it falls through to the real
//   network and surfaces as an ApiError. That's a recoverable error state,
//   not an infinite spinner.
// - The first paint is essentially instant on the second-and-onwards load.

const MOCKS_ENABLED = process.env.NEXT_PUBLIC_USE_MOCKS === "true";
const HARD_BOOT_TIMEOUT_MS = 1_500;

let mswStartPromise: Promise<void> | null = null;

function startMsw(): Promise<void> {
  if (mswStartPromise) return mswStartPromise;
  mswStartPromise = import("@/mocks/browser").then(async ({ worker }) => {
    await worker.start({
      onUnhandledRequest: "bypass",
      serviceWorker: { url: "/mockServiceWorker.js" },
    });
  });
  return mswStartPromise;
}

function hasAuthHintCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split("; ")
    .some((c) => c.startsWith(`${AUTH_HINT_COOKIE}=`) && !c.endsWith("="));
}

export function MswProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      setReady(true);
      return;
    }

    let mounted = true;

    // Why we wait for MSW (with a hard cap):
    // The service worker takes a few hundred ms to register and start
    // controlling the page on a fresh tab. If we render before that
    // happens, the very first API request (sign-in, etc.) races past
    // MSW and hits the real network → 404. That bug looked exactly like
    // "MSW isn't working". So we DO wait, but we cap the wait at
    // HARD_BOOT_TIMEOUT_MS so a broken/stuck SW can never trap the user
    // on the spinner — we log a warning and proceed without mocks.
    const mswReady: Promise<void> = MOCKS_ENABLED
      ? Promise.race([
          startMsw().catch((err: unknown) => {
            console.error(
              "[msw] init failed; proceeding without mocks",
              err,
            );
          }),
          new Promise<void>((resolve) =>
            setTimeout(() => {
              console.warn(
                `[msw] init didn't finish within ${HARD_BOOT_TIMEOUT_MS}ms; ` +
                  "proceeding without mocks. If this fires every load, " +
                  "clear site data via DevTools → Application → Storage.",
              );
              resolve();
            }, HARD_BOOT_TIMEOUT_MS),
          ),
        ])
      : Promise.resolve();

    // Rehydrate the auth store from sessionStorage. The cookie outlives
    // sessionStorage (which is cleared on tab close), so a fresh tab can
    // land here with a cookie but no session — we clear the cookie and
    // bounce to /sign-in below.
    const authRehydrate: Promise<unknown> = Promise.resolve(
      useAuthStore.persist.rehydrate(),
    ).catch((err: unknown) => {
      console.error("[auth] rehydrate failed", err);
    });

    void Promise.all([mswReady, authRehydrate]).then(() => {
      if (!mounted) return;

      const { user, clearSession } = useAuthStore.getState();
      if (!user && hasAuthHintCookie()) {
        clearSession();
        // window.location.assign() to the current URL is a no-op or a
        // wasteful reload, and crucially would mean we never call
        // setReady() — see the "stuck on spinner" bug history.
        if (window.location.pathname !== "/sign-in") {
          window.location.assign("/sign-in");
          return; // navigation in flight; page is unmounting
        }
      }
      setReady(true);
    });

    return () => {
      mounted = false;
    };
  }, []);

  if (!ready) return <LoadingScreen message="Loading…" />;
  return <>{children}</>;
}
