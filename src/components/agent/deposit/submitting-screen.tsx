"use client";

import { Loader2 } from "lucide-react";
import Image from "next/image";

// Full-viewport overlay that the deposit wizard shows while POST
// /transactions/deposits is in flight. Fixed positioning covers the agent
// shell (top bar + sidebar) so the user can't accidentally navigate away
// mid-submit. `z-50` puts it above the Toaster too.
export function SubmittingScreen() {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background"
      role="status"
      aria-live="polite"
    >
      <Image
        src="/lyfe-logo.png"
        alt="Lyfe"
        width={96}
        height={96}
        priority
        className="rounded-xl"
      />
      <div className="mt-2 flex items-center gap-3">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        <p className="text-sm font-medium">Processing…</p>
      </div>
      <p className="text-xs text-muted-foreground">
        Do not close this page
      </p>
    </div>
  );
}
