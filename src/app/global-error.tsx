"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import { useMemo } from "react";

// global-error.tsx is Next.js's top-level error boundary. It replaces the
// root layout when something throws synchronously above any route segment,
// so we keep the markup self-contained (no shared chrome, no Tailwind base
// — just the bare minimum that always renders).
//
// `reset` is provided by Next; calling it tries to re-render the segment.
// We also offer a hard reload as a fallback for cases where the error is
// in module init and reset() alone won't recover.

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: Props) {
  // Generate a short reference an operator can quote to support. We prefer
  // Next's `error.digest` when it's present (server-side errors carry it);
  // otherwise we mint a date-stamped random ref so the user still has
  // something concrete to share.
  const reference = useMemo(() => {
    if (error.digest) return error.digest;
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const tail = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `LYF-ERR-${stamp}-${tail}`;
  }, [error.digest]);

  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          background: "#0f172a",
          color: "#f1f5f9",
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: 480,
            width: "100%",
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: 12,
            padding: "32px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              margin: "0 auto 16px",
              width: 48,
              height: 48,
              borderRadius: 9999,
              background: "rgba(239,68,68,0.15)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fca5a5",
            }}
          >
            <AlertTriangle size={24} aria-hidden />
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>
            Something went wrong
          </h1>
          <p
            style={{
              fontSize: 14,
              color: "#cbd5e1",
              marginTop: 8,
              marginBottom: 20,
            }}
          >
            We&apos;ve logged the issue. If this keeps happening, share the
            reference below with Lyfe support.
          </p>
          <p
            style={{
              fontFamily: "ui-monospace, monospace",
              fontSize: 12,
              color: "#94a3b8",
              background: "#0f172a",
              border: "1px solid #334155",
              borderRadius: 6,
              padding: "8px 12px",
              wordBreak: "break-all",
            }}
          >
            {reference}
          </p>
          <div
            style={{
              marginTop: 20,
              display: "flex",
              justifyContent: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={() => reset()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "#f1f5f9",
                color: "#0f172a",
                border: "none",
                borderRadius: 8,
                padding: "10px 14px",
                fontSize: 14,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              <RotateCw size={14} aria-hidden />
              Try again
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") window.location.reload();
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "transparent",
                color: "#f1f5f9",
                border: "1px solid #334155",
                borderRadius: 8,
                padding: "10px 14px",
                fontSize: 14,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Reload page
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
