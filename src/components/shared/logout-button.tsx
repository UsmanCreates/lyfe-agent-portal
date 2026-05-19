"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/api/auth";
import { useAuthStore } from "@/stores/auth.store";
import { ApiError } from "@/types";

// Temporary sign-out control. The user asked for this on the dashboard until
// the real navigation chrome lands; once we have a nav bar this lives there.
export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    try {
      await signOut();
    } catch (err) {
      // We still clear local state and redirect even if the server call
      // failed (network blip, already-expired token, etc.) — trapping the
      // user on a page they want to leave is worse than a missed audit log.
      // A 401 is expected when the token is already invalid, so we swallow
      // it silently; other errors surface as a toast.
      if (err instanceof ApiError && err.status !== 401) {
        toast.error(`Sign-out request failed: ${err.message}`);
      }
    }
    useAuthStore.getState().clearSession();
    router.push("/sign-in");
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleClick}
      disabled={pending}
    >
      <LogOut className="mr-2 h-4 w-4" />
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
